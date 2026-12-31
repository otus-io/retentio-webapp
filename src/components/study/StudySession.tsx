'use client'

import AppButton from '@/components/app/AppButton'
import AppError from '@/components/app/AppError'
import AppSelect from '@/components/app/AppSelect'
import DeckBadges from '@/components/decks/DeckBadges'
import DecksAction from '@/components/decks/DecksAction'
import { deckMenuActions } from '@/components/decks/deckMenuActions'
import DeckSharingSheet, { type DeckSheetKind } from '@/components/decks/DeckSharingSheet'
import LayoutPage from '@/components/layout/LayoutPage'
import PostponePrompt from '@/components/study/PostponePrompt'
import StudyAnswerControls from '@/components/study/StudyAnswerControls'
import StudyAutoplayModal from '@/components/study/StudyAutoplayModal'
import StudyCardMenu from '@/components/study/StudyCardMenu'
import StudyCardSide from '@/components/study/StudyCardSide'
import StudyDeleteCardDialog from '@/components/study/StudyDeleteCardDialog'
import StudyDoneScreen, { type StudyDone } from '@/components/study/StudyDoneScreen'
import StudyDueProgress from '@/components/study/StudyDueProgress'
import StudyFlipCard from '@/components/study/StudyFlipCard'
import StudyEditFactModal from '@/components/study/StudyEditFactModal'
import StudyMoreHeader from '@/components/study/StudyMoreHeader'
import StudyReportModal from '@/components/study/StudyReportModal'
import { usePostponeOffer } from '@/hooks/usePostponeOffer'
import { loadAutoplayColumns, saveAutoplayColumns, unlockAutoplay } from '@/lib/audio-autoplay'
import { isLoggedToday, logToday } from '@/lib/daily-log'
import { showFailToast, showSuccessToast, showWarningToast } from '@/lib/ui'
import {
  deleteCardAction,
  getNextCardAction,
  getStudyTagsAction,
  hideCardAction,
  type NextCardResult,
  reviewCardAction,
} from '@/modules/cards/cards.action'
import { getDeckSharingStatusAction } from '@/modules/deck-sharing/deck-sharing.action'
import type { DeckSharingStatus } from '@/modules/deck-sharing/deck-sharing.schema'
import {
  computeIntervalRange,
  type IntervalRange,
  type StudyCard,
  type StudyMode,
  type StudyMore,
} from '@/modules/cards/cards.schema'
import type { PostponePreview } from '@/modules/cards/postpone'
import type { Deck } from '@/modules/decks/decks.schema'
import { flagFactForRecheckAction } from '@/modules/quality/quality.action'
import type { Tag } from '@/modules/tags/tags.schema'
import { formatErrorMessage } from '@/utils/format'
import { Card, Spinner } from '@heroui/react'
import { PartyPopper } from 'lucide-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { Key } from 'react'
import { useEffect, useEffectEvent, useRef, useState, useTransition } from 'react'

const ALL_TAGS = '__all__'
/** Being away this long ends studying more, so that overdue cards do not wait behind it. */
const STUDY_MORE_AWAY_MS = 12 * 3600 * 1000

/** When the next card falls due, in this device's time (ms). */
const dueAt = (more: StudyMore) => Date.now() + more.next_due_in * 1000

interface StudySessionProps {
  deck: Deck
  /** Tags used on this deck's facts (what `tag_id` filters by) */
  tags: Tag[]
}

export default function StudySession({ deck, tags: initialTags }: StudySessionProps) {
  const t = useTranslations('study')
  const tRoot = useTranslations()
  const imported = !!deck.source_deck_id
  const postpone = usePostponeOffer(deck.id)
  const [loadedTags, setLoadedTags] = useState<Tag[] | null>(null)
  const tags = loadedTags ?? initialTags
  const [tagId, setTagId] = useState<string>(ALL_TAGS)
  const [mode, setMode] = useState<StudyMode>('due')
  /** Cards to learn (`unseen`) or all seen ones (`again`), and how many of them are reviewed. */
  const [batch, setBatch] = useState({ size: 0, reviewed: 0 })
  const [done, setDone] = useState<StudyDone | null>(null)
  const [postponePreview, setPostponePreview] = useState<PostponePreview | null>(null)
  /** Bumped by every load and answer; a response that belongs to an earlier one is dropped. */
  const loadSeq = useRef(0)
  /** A due card was reviewed since the user last went to the due cards. */
  const hasReviewedDue = useRef(false)
  /** Cards reviewed since `again` was chosen. */
  const reviewedAgain = useRef(new Set<string>())
  const [result, setResult] = useState<NextCardResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [revealed, setRevealed] = useState(false)
  // 像 Tinder：复习后旧卡的快照向选择方向飞出（点在默认值左侧偏难→向左，右侧偏易→向右）。
  // 快照与数据加载解耦，动画播完自行移除，因此网络再快也不会把飞行中的卡截断。
  const [leaving, setLeaving] = useState<{ card: StudyCard, dir: 'left' | 'right' } | null>(null)
  // 飞出时垫在下面的下一张卡（来自 next_card），直到真实响应到达；若是同一张则无缝替换
  const [preview, setPreview] = useState<StudyCard | null>(null)
  // 刚复习的卡：在下一张加载完成（或复习失败）前保持隐藏，与飞出动画的时长无关，慢网络下也不会"弹回"
  const [reviewedId, setReviewedId] = useState<string | null>(null)
  const [interval, setIntervalSec] = useState(0)
  const [studied, setStudied] = useState(0)
  const [due, setDue] = useState<number | null>(null)
  /** Due count when the session started; progress is measured against it, as in the mobile app. */
  const [dueTarget, setDueTarget] = useState<number | null>(null)
  const [isPending, startTransition] = useTransition()
  /** The card as it was shown when deleting it was asked for, which a reload may replace. */
  const [deleteCard, setDeleteCard] = useState<StudyCard | null>(null)
  const [isReportOpen, setIsReportOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [sheet, setSheet] = useState<DeckSheetKind | null>(null)
  const [autoplayColumns, setAutoplayColumns] = useState(() => loadAutoplayColumns(deck.id))
  const [isAutoplayOpen, setIsAutoplayOpen] = useState(false)
  const [sharing, setSharing] = useState<DeckSharingStatus | null>(null)
  // Bumped after a fact edit, which can leave the deck with changes to publish.
  const [sharingStale, setSharingStale] = useState(0)

  const [range, setRange] = useState<IntervalRange | null>(null)
  // The postpone prompt comes before the card.
  const card = postponePreview ? null : result?.card?.card ?? null
  const isLastOfBatch = mode === 'unseen' && batch.reviewed + 1 >= batch.size
  const upcoming = result?.card?.next_card ?? null
  // 复习请求进行中、当前卡正在飞出（或已被清空）时，露出垫底的下一张；隐藏/删除不复用上次的预览
  const showPreview = !!preview && isPending && !!reviewedId && (!card || card.id === reviewedId)
  // Once a card has been shown, the card stage keeps its height through a slow reload, so the page does not jump.
  const [hadCard, setHadCard] = useState(false)
  if (card && !hadCard) setHadCard(true)
  const reloading = hadCard && isPending && !result
  const showStage = !postponePreview && (!!card || !!leaving || showPreview || reloading)

  const fetchCard = (filter: string, nextMode: StudyMode) =>
    getNextCardAction(deck.id, nextMode, filter === ALL_TAGS ? undefined : filter)
      .catch((e): ActionState<NextCardResult> => ({ success: false, error: formatErrorMessage(e) }))

  /** True once per local day for each deck and tag, when the last due card was just reviewed. */
  const celebrate = (filter: string) => {
    const id = filter === ALL_TAGS ? deck.id : `${deck.id}/${filter}`
    if (!hasReviewedDue.current || isLoggedToday('study-celebrated', id)) return false
    logToday('study-celebrated', id)
    return true
  }

  function load(filter: string, nextMode: StudyMode) {
    const seq = ++loadSeq.current
    startTransition(async () => {
      const res = await fetchCard(filter, nextMode)
      if (seq !== loadSeq.current) return
      if (!res.success || !res.data) {
        setError(String(res.error ?? ''))
        setLeaving(null)
        setPreview(null)
        setReviewedId(null)
        return
      }
      const next = res.data.card?.card
      if (!next && nextMode !== 'due') {
        startStudy(filter)
        return
      }
      const more = res.data.meta.more
      const nextDueAt = more ? dueAt(more) : 0
      const offered = await postpone.handleLoaded(res.data.meta)
      if (seq !== loadSeq.current) return
      setError(null)
      setRevealed(false)
      setReviewedId(null)
      setResult(res.data)
      setPostponePreview(offered)
      setDone(next || !more
        ? null
        : { more, nextDueAt, isCardDue: false, isCelebrated: !offered && celebrate(filter) })
      const liveDue = res.data.stats?.due_cards
      if (liveDue != null) {
        setDue(liveDue)
        setDueTarget((prev) => prev ?? liveDue)
      }
      const nextRange = next
        ? computeIntervalRange(Math.floor(Date.now() / 1000), next.last_review, next.due_date)
        : null
      setRange(nextRange)
      setIntervalSec(nextRange?.def ?? 0)
    })
  }

  /** Every change of mode or tag drops the cards on hand and starts new counts. */
  function startStudy(filter: string, nextMode: StudyMode = 'due', size = 0) {
    hasReviewedDue.current = false
    reviewedAgain.current.clear()
    postpone.requestOffer()
    setMode(nextMode)
    setBatch({ size, reviewed: 0 })
    setResult(null)
    setDone(null)
    setPostponePreview(null)
    setError(null)
    setDue(null)
    setDueTarget(null)
    setStudied(0)
    load(filter, nextMode)
  }

  /** The list opens at once; tags added since the page loaded follow. A failed request keeps the known ones. */
  const refreshTags = async () => {
    const fresh = await getStudyTagsAction(deck.id).catch(() => [])
    if (fresh.length > 0) setLoadedTags(fresh)
  }

  const changeTag = (filter: string) => {
    if (filter === tagId) return
    setTagId(filter)
    startStudy(filter)
  }

  const start = useEffectEvent(() => load(tagId, mode))
  useEffect(() => {
    start()
  }, [deck.id])

  /** Updates the done screen in the background; its choices stay usable, and a failure changes nothing. */
  const refreshDone = async () => {
    const seq = ++loadSeq.current
    const res = await fetchCard(tagId, 'due')
    if (seq !== loadSeq.current || !res.success || !res.data) return
    const { card: served, meta } = res.data
    const { more } = meta
    const nextDueAt = more ? dueAt(more) : 0
    postpone.requestOffer()
    const offered = await postpone.handleLoaded(meta)
    if (seq !== loadSeq.current) return
    setPostponePreview(offered)
    setDone((prev) => {
      if (!prev || (!served?.card && !more)) return null
      return served?.card || !more ? { ...prev, isCardDue: true } : { ...prev, more, nextDueAt, isCardDue: false }
    })
  }

  const offerAgain = async () => {
    const seq = loadSeq.current
    const offered = await postpone.loadPreview()
    if (offered && seq === loadSeq.current) setPostponePreview(offered)
  }

  const isDialogOpen = isEditOpen || isReportOpen
  /** Time away of a return that is not handled yet, because a dialog was open. */
  const skippedAwayMs = useRef<number | null>(null)
  const handleReturn = useEffectEvent((awayMs: number) => {
    // Replacing the card would close the dialog and lose what the user typed, so this waits until it is closed.
    if (isDialogOpen) {
      skippedAwayMs.current = Math.max(skippedAwayMs.current ?? 0, awayMs)
      return
    }
    if (mode !== 'due') {
      if (awayMs >= STUDY_MORE_AWAY_MS) startStudy(tagId)
      return
    }
    if (done && !postponePreview) {
      refreshDone()
      return
    }
    // Answering an old card would end the break before the prompt appears, so it is loaded again first.
    const next = postpone.checkReturn()
    if (next === 'reload') startStudy(tagId)
    if (next === 'offer') offerAgain()
  })
  useEffect(() => {
    let leftAt = Date.now()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') leftAt = Date.now()
      else handleReturn(Date.now() - leftAt)
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])
  useEffect(() => {
    const awayMs = skippedAwayMs.current
    if (isDialogOpen || awayMs === null) return
    skippedAwayMs.current = null
    handleReturn(awayMs)
  }, [isDialogOpen])

  // What is new on this deck, as on the mobile deck screen; refreshed whenever a sheet closes or a fact is saved.
  useEffect(() => {
    if (sheet) return
    let live = true
    getDeckSharingStatusAction(deck.id).then((status) => { if (live) setSharing(status) })
    return () => { live = false }
  }, [deck.id, sheet, sharingStale])

  /** Counts each card once. A card never reviewed was not in the total, so reviewing it adds it. */
  const countAgain = (changed: StudyCard, isRemoved: boolean) => {
    const wasUnseen = changed.due_date - changed.last_review === 1
    if (isRemoved) reviewedAgain.current.delete(changed.id)
    else reviewedAgain.current.add(changed.id)
    let change = 0
    if (wasUnseen && !isRemoved) change = 1
    if (!wasUnseen && isRemoved) change = -1
    const reviewed = reviewedAgain.current.size
    setBatch((prev) => ({ size: prev.size + change, reviewed }))
  }

  /** `changed` is the card a successful `mutate` reviews, or with `isRemoved` hides or deletes. */
  const submit = (mutate: () => Promise<ActionState>, changed: StudyCard, isRemoved = false) => {
    const seq = ++loadSeq.current
    startTransition(async () => {
      const res = await mutate()
      if (seq !== loadSeq.current) return
      if (!res.success) {
        setError(String(res.error ?? ''))
        setLeaving(null)
        setPreview(null)
        setReviewedId(null)
        return
      }
      if (mode === 'again') countAgain(changed, isRemoved)
      if (!isRemoved) {
        postpone.handleReviewed()
        setStudied((n) => n + 1)
        if (mode === 'due') hasReviewedDue.current = true
        if (isLastOfBatch) {
          startStudy(tagId)
          return
        }
        if (mode === 'unseen') setBatch({ ...batch, reviewed: batch.reviewed + 1 })
      }
      // Drop the reviewed card so a failed reload cannot submit it again.
      setResult(null)
      load(tagId, mode)
    })
  }

  const applyPostpone = (preview: PostponePreview, steps: number) => {
    setError(null)
    startTransition(async () => {
      const outcome = await postpone.apply(preview, steps)
      if (outcome === 'failed') {
        setError(t('postpone-failed'))
        return
      }
      if (outcome === 'conflict') showWarningToast(t('postpone-conflict'))
      startStudy(tagId)
    })
  }

  const declinePostpone = () => {
    // The done screen behind the prompt may be out of date, too.
    if (postpone.decline() || done) startStudy(tagId)
    else setPostponePreview(null)
  }

  const handleNext = (reviewed: StudyCard, reviewedRange: IntervalRange, seconds: number) => {
    setLeaving({ card: reviewed, dir: seconds < reviewedRange.def ? 'left' : 'right' })
    setReviewedId(reviewed.id)
    setPreview(isLastOfBatch ? null : upcoming)
    submit(() => reviewCardAction({ deckId: deck.id, cardId: reviewed.id, interval: seconds }), reviewed)
  }

  const flagForRecheck = async (factId: string) => {
    try {
      const res = await flagFactForRecheckAction(deck.id, factId)
      if (!res.success) return showFailToast(res.error)
      showSuccessToast(tRoot('qa.flag-recheck-done'))
      // Flagging can close the last open QA request.
      setSharingStale((n) => n + 1)
    } catch (e) {
      showFailToast(e)
    }
  }

  const handleMenu = (shown: StudyCard) => (key: Key) => {
    switch (key) {
      case 'hide':
        submit(() => hideCardAction({ deckId: deck.id, cardId: shown.id }), shown, true)
        break
      case 'edit':
        setIsEditOpen(true)
        break
      case 'report':
        setIsReportOpen(true)
        break
      case 'flag':
        flagForRecheck(shown.fact_id)
        break
      case 'delete':
        setDeleteCard(shown)
        break
    }
  }

  /** Audio only plays by itself on a card that nothing covers. */
  const isUncovered = !isDialogOpen && !isAutoplayOpen && !sheet && !deleteCard
  const autoplayFace = (isBack: boolean) => ({
    columns: autoplayColumns,
    active: isUncovered && revealed === isBack && card?.id !== reviewedId,
  })
  const unlock = autoplayColumns.size > 0 ? unlockAutoplay : undefined

  const changeAutoplay = (columns: Set<string>) => {
    setAutoplayColumns(columns)
    saveAutoplayColumns(deck.id, columns)
    if (columns.size > 0) unlockAutoplay()
  }

  const tagItems = [{ id: ALL_TAGS, name: t('all-tags') }, ...tags.map((e) => ({ id: e.id, name: e.name }))]
  const tagName = tagId === ALL_TAGS ? undefined : tags.find((e) => e.id === tagId)?.name
  const target = dueTarget ?? 0
  // Live progress toward the frozen target, with this session's reviews as a floor when new cards fall due.
  const liveCleared = due != null && due < target ? target - due : 0
  const cleared = Math.max(liveCleared, Math.min(studied, target))

  return (
    <LayoutPage
      breadcrumbs={[
        { href: '/decks', title: tRoot('term.decks') },
        { href: `/decks/${deck.id}`, title: deck.name },
      ]}
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-4" onClickCapture={unlock} onKeyDownCapture={unlock}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          {tagItems.length > 1 && (
            <AppSelect
              label={t('tag-filter')}
              items={tagItems}
              value={tagId}
              isDisabled={isPending}
              onOpenChange={(isOpen) => {
                if (isOpen) refreshTags()
              }}
              onChange={(key) => changeTag(String(key ?? ALL_TAGS))}
            />
          )}
          {/* Badges and the deck menu, lined up above the card menu in the card's top-right corner. */}
          <span className="ml-auto flex items-center pr-3">
            <DeckBadges deck={deck} sharing={sharing ?? undefined} onOpenSheet={setSheet} />
            <DecksAction
              deck={deck}
              actions={deckMenuActions(deck)}
              onOpenSheet={setSheet}
              onOpenAutoplay={() => setIsAutoplayOpen(true)}
            />
          </span>
        </div>

        {mode !== 'due' && !postponePreview && (
          <StudyMoreHeader
            mode={mode}
            reviewed={batch.reviewed}
            size={batch.size}
            isPending={isPending}
            onStop={() => startStudy(tagId)}
          />
        )}
        {mode === 'due' && dueTarget !== null && !done && !postponePreview && (
          <StudyDueProgress cleared={cleared} target={target} />
        )}

        <AppError error={error} />

        {!result && isPending && !leaving && !showPreview && !reloading && (
          <div className="flex justify-center py-16"><Spinner /></div>
        )}

        {!result && !isPending && error && (
          <AppButton variant="secondary" className="self-center" onPress={() => load(tagId, mode)}>
            {tRoot('common.retry')}
          </AppButton>
        )}

        {postponePreview && (
          <PostponePrompt
            // A new preview starts at its own position.
            key={`${postponePreview.latest_review}/${postponePreview.queue_start}`}
            preview={postponePreview}
            tagName={tagName}
            isPending={isPending}
            onApply={(steps) => applyPostpone(postponePreview, steps)}
            onDecline={declinePostpone}
          />
        )}

        {done && !postponePreview && (
          <StudyDoneScreen
            done={done}
            name={tagName ?? deck.name}
            rate={deck.rate}
            hasTag={tagId !== ALL_TAGS}
            onContinue={() => startStudy(tagId)}
            onReview={(next) => startStudy(tagId, next, next === 'again' ? done.more.seen : 0)}
            onLearn={(count) => startStudy(tagId, 'unseen', count)}
            onStudyDeck={() => changeTag(ALL_TAGS)}
          />
        )}

        {result && !card && !done && !postponePreview && (
          <Card className="items-center gap-3 py-16 text-center">
            <PartyPopper className="size-10 text-accent" />
            <Card.Title>{t('caught-up-title')}</Card.Title>
            <Card.Description>{t('caught-up-description')}</Card.Description>
            <AppButton variant="secondary" isPending={isPending} onPress={() => load(tagId, mode)}>
              {t('reload')}
            </AppButton>
          </Card>
        )}

        {showStage && (
          <div className="relative h-[min(60vh,28rem)]">
            {showPreview && preview && (
              <Card
                className={clsx(
                  'absolute inset-0 animate-[card-enter_300ms_ease-out]',
                  'justify-center overflow-y-auto py-6',
                )}
              >
                <StudyCardSide entries={preview.front} deckId={deck.id} factId={preview.fact_id} imported={imported} />
              </Card>
            )}
            {card && range && (
              <div
                key={card.id}
                className={clsx(
                  'absolute inset-0',
                  card.id === reviewedId && 'invisible',
                  card.id !== preview?.id && 'animate-[card-enter_220ms_ease-out]',
                )}
              >
                <StudyFlipCard
                  revealed={revealed}
                  onFlip={() => setRevealed((r) => !r)}
                  label={t('flip-card')}
                  menu={(
                    <StudyCardMenu
                      isDisabled={isPending}
                      imported={imported}
                      onAction={handleMenu(card)}
                    />
                  )}
                  front={(
                    <StudyCardSide
                      entries={card.front}
                      deckId={deck.id}
                      factId={card.fact_id}
                      imported={imported}
                      autoplay={autoplayFace(false)}
                    />
                  )}
                  back={(
                    <StudyCardSide
                      entries={card.back}
                      deckId={deck.id}
                      factId={card.fact_id}
                      imported={imported}
                      autoplay={autoplayFace(true)}
                    />
                  )}
                />
              </div>
            )}
            {reloading && !leaving && !showPreview && (
              <div className="absolute inset-0 flex items-center justify-center"><Spinner /></div>
            )}
            {leaving && (
              <div
                key={`leaving-${leaving.card.id}`}
                aria-hidden
                data-testid="leaving-card"
                className={clsx(
                  'pointer-events-none absolute inset-0',
                  leaving.dir === 'left'
                    ? 'animate-[card-exit-left_350ms_ease-in_forwards]'
                    : 'animate-[card-exit-right_350ms_ease-in_forwards]',
                )}
                onAnimationEnd={(e) => {
                  if (e.target === e.currentTarget) setLeaving(null)
                }}
              >
                <Card className="size-full justify-center overflow-y-auto py-6">
                  <StudyCardSide
                    entries={leaving.card.back}
                    deckId={deck.id}
                    factId={leaving.card.fact_id}
                    imported={imported}
                  />
                </Card>
              </div>
            )}
          </div>
        )}

        {showStage && (
          // Fixed height so flipping, hover and card changes never move the page below the card.
          <div className="flex h-28 flex-col justify-center">
            {card && range && (
              <StudyAnswerControls
                revealed={revealed}
                range={range}
                interval={interval}
                onIntervalChange={setIntervalSec}
                isPending={isPending}
                onShowAnswer={() => setRevealed(true)}
                onNext={(seconds) => handleNext(card, range, seconds)}
              />
            )}
          </div>
        )}
      </div>

      <StudyDeleteCardDialog
        isOpen={!!deleteCard}
        onClose={() => setDeleteCard(null)}
        onConfirm={() => {
          const shown = deleteCard as StudyCard
          setDeleteCard(null)
          submit(() => deleteCardAction({ deckId: deck.id, cardId: shown.id }), shown, true)
        }}
      />

      {isAutoplayOpen && (
        <StudyAutoplayModal
          fields={deck.fields}
          columns={autoplayColumns}
          onChange={changeAutoplay}
          onClose={() => setIsAutoplayOpen(false)}
        />
      )}

      {sheet && <DeckSharingSheet deck={deck} kind={sheet} onClose={() => setSheet(null)} />}

      {card && isEditOpen && (
        <StudyEditFactModal
          deckId={deck.id}
          fields={deck.fields}
          factId={card.fact_id}
          isOpen={isEditOpen}
          setIsOpen={setIsEditOpen}
          onSaved={() => {
            load(tagId, mode)
            setSharingStale((n) => n + 1)
          }}
          imported={imported}
        />
      )}

      {card && imported && (
        <StudyReportModal
          key={card.fact_id}
          importDeckId={deck.id}
          factId={card.fact_id}
          isOpen={isReportOpen}
          setIsOpen={setIsReportOpen}
          onSuccess={() => showSuccessToast(t('report-sent'))}
          onFixYourself={() => setIsEditOpen(true)}
        />
      )}
    </LayoutPage>
  )
}
