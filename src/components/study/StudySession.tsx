'use client'

import AppButton from '@/components/app/AppButton'
import AppError from '@/components/app/AppError'
import AppSelect from '@/components/app/AppSelect'
import DeckBadges from '@/components/decks/DeckBadges'
import DecksAction from '@/components/decks/DecksAction'
import { deckMenuActions } from '@/components/decks/deckMenuActions'
import DeckSharingSheet, { type DeckSheetKind } from '@/components/decks/DeckSharingSheet'
import LayoutPage from '@/components/layout/LayoutPage'
import StudyAnswerControls from '@/components/study/StudyAnswerControls'
import StudyCardMenu from '@/components/study/StudyCardMenu'
import StudyCardSide from '@/components/study/StudyCardSide'
import StudyDeleteCardDialog from '@/components/study/StudyDeleteCardDialog'
import StudyDueProgress from '@/components/study/StudyDueProgress'
import StudyFlipCard from '@/components/study/StudyFlipCard'
import StudyEditFactModal from '@/components/study/StudyEditFactModal'
import StudyReportModal from '@/components/study/StudyReportModal'
import { showFailToast, showSuccessToast } from '@/lib/ui'
import {
  deleteCardAction,
  getNextCardAction,
  hideCardAction,
  type NextCardResult,
  reviewCardAction,
} from '@/modules/cards/cards.action'
import { getDeckSharingStatusAction } from '@/modules/deck-sharing/deck-sharing.action'
import type { DeckSharingStatus } from '@/modules/deck-sharing/deck-sharing.schema'
import { computeIntervalRange, type IntervalRange, type StudyCard } from '@/modules/cards/cards.schema'
import type { Deck } from '@/modules/decks/decks.schema'
import { flagFactForRecheckAction } from '@/modules/quality/quality.action'
import type { Tag } from '@/modules/tags/tags.schema'
import { Card, Spinner } from '@heroui/react'
import { PartyPopper } from 'lucide-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { Key } from 'react'
import { useCallback, useEffect, useState, useTransition } from 'react'

const ALL_TAGS = '__all__'

interface StudySessionProps {
  deck: Deck
  /** Tags used on this deck's facts (what `tag_id` filters by) */
  tags: Tag[]
}

export default function StudySession({ deck, tags }: StudySessionProps) {
  const t = useTranslations('study')
  const tRoot = useTranslations()
  const imported = !!deck.source_deck_id
  const [tagId, setTagId] = useState<string>(ALL_TAGS)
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
  const [deleteCardId, setDeleteCardId] = useState<string | null>(null)
  const [isReportOpen, setIsReportOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [sheet, setSheet] = useState<DeckSheetKind | null>(null)
  const [sharing, setSharing] = useState<DeckSharingStatus | null>(null)
  // Bumped after a fact edit, which can leave the deck with changes to publish.
  const [sharingStale, setSharingStale] = useState(0)

  const [range, setRange] = useState<IntervalRange | null>(null)
  const card = result?.card?.card ?? null
  const upcoming = result?.card?.next_card ?? null
  // 复习请求进行中、当前卡正在飞出（或已被清空）时，露出垫底的下一张；隐藏/删除不复用上次的预览
  const showPreview = !!preview && isPending && !!reviewedId && (!card || card.id === reviewedId)
  // Once a card has been shown, the card stage keeps its height through a slow reload, so the page does not jump.
  const [hadCard, setHadCard] = useState(false)
  if (card && !hadCard) setHadCard(true)
  const reloading = hadCard && isPending && !result
  const showStage = !!card || !!leaving || showPreview || reloading

  const load = useCallback((filter: string) => {
    startTransition(async () => {
      const res = await getNextCardAction(deck.id, filter === ALL_TAGS ? undefined : filter)
      if (!res.success || !res.data) {
        setError(String(res.error ?? ''))
        setLeaving(null)
        setPreview(null)
        setReviewedId(null)
        return
      }
      setError(null)
      setRevealed(false)
      setReviewedId(null)
      setResult(res.data)
      const liveDue = res.data.stats?.due_cards
      if (liveDue != null) {
        setDue(liveDue)
        setDueTarget((prev) => prev ?? liveDue)
      }
      const next = res.data.card?.card
      const nextRange = next
        ? computeIntervalRange(Math.floor(Date.now() / 1000), next.last_review, next.due_date)
        : null
      setRange(nextRange)
      setIntervalSec(nextRange?.def ?? 0)
    })
  }, [deck.id])

  useEffect(() => {
    load(tagId)
  }, [load, tagId])

  // What is new on this deck, as on the mobile deck screen; refreshed whenever a sheet closes or a fact is saved.
  useEffect(() => {
    if (sheet) return
    let live = true
    getDeckSharingStatusAction(deck.id).then((status) => { if (live) setSharing(status) })
    return () => { live = false }
  }, [deck.id, sheet, sharingStale])

  const submit = useCallback((mutate: () => Promise<ActionState>, countAsStudied: boolean) => {
    startTransition(async () => {
      const res = await mutate()
      if (!res.success) {
        setError(String(res.error ?? ''))
        setLeaving(null)
        setPreview(null)
        setReviewedId(null)
        return
      }
      if (countAsStudied) setStudied((n) => n + 1)
      // Drop the reviewed card so a failed reload cannot submit it again.
      setResult(null)
      load(tagId)
    })
  }, [load, tagId])

  const handleNext = (reviewed: StudyCard, reviewedRange: IntervalRange, seconds: number) => {
    setLeaving({ card: reviewed, dir: seconds < reviewedRange.def ? 'left' : 'right' })
    setReviewedId(reviewed.id)
    setPreview(upcoming)
    submit(() => reviewCardAction({ deckId: deck.id, cardId: reviewed.id, interval: seconds }), true)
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

  const handleMenu = (cardId: string, factId: string) => (key: Key) => {
    switch (key) {
      case 'hide':
        submit(() => hideCardAction({ deckId: deck.id, cardId }), false)
        break
      case 'edit':
        setIsEditOpen(true)
        break
      case 'report':
        setIsReportOpen(true)
        break
      case 'flag':
        flagForRecheck(factId)
        break
      case 'delete':
        setDeleteCardId(cardId)
        break
    }
  }

  const tagItems = [{ id: ALL_TAGS, name: t('all-tags') }, ...tags.map((e) => ({ id: e.id, name: e.name }))]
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
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          {tagItems.length > 1 && (
            <AppSelect
              label={t('tag-filter')}
              items={tagItems}
              value={tagId}
              isDisabled={isPending}
              onChange={(key) => {
                // Due counts are narrowed by the tag, so a new filter starts a new progress target.
                setDue(null)
                setDueTarget(null)
                setStudied(0)
                setTagId(String(key ?? ALL_TAGS))
              }}
            />
          )}
          {/* Badges and the deck menu, lined up above the card menu in the card's top-right corner. */}
          <span className="ml-auto flex items-center pr-3">
            <DeckBadges deck={deck} sharing={sharing ?? undefined} onOpenSheet={setSheet} />
            <DecksAction deck={deck} actions={deckMenuActions(deck)} onOpenSheet={setSheet} />
          </span>
        </div>

        {dueTarget !== null && <StudyDueProgress cleared={cleared} target={target} />}

        <AppError error={error} />

        {!result && isPending && !leaving && !showPreview && !reloading && (
          <div className="flex justify-center py-16"><Spinner /></div>
        )}

        {!result && !isPending && error && (
          <AppButton variant="secondary" className="self-center" onPress={() => load(tagId)}>
            {tRoot('common.retry')}
          </AppButton>
        )}

        {result && !card && (
          <Card className="items-center gap-3 py-16 text-center">
            <PartyPopper className="size-10 text-accent" />
            <Card.Title>{t('caught-up-title')}</Card.Title>
            <Card.Description>{t('caught-up-description')}</Card.Description>
            <AppButton variant="secondary" isPending={isPending} onPress={() => load(tagId)}>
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
                      onAction={handleMenu(card.id, card.fact_id)}
                    />
                  )}
                  front={(
                    <StudyCardSide entries={card.front} deckId={deck.id} factId={card.fact_id} imported={imported} />
                  )}
                  back={(
                    <StudyCardSide entries={card.back} deckId={deck.id} factId={card.fact_id} imported={imported} />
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
        isOpen={!!deleteCardId}
        onClose={() => setDeleteCardId(null)}
        onConfirm={() => {
          const cardId = deleteCardId as string
          setDeleteCardId(null)
          submit(() => deleteCardAction({ deckId: deck.id, cardId }), false)
        }}
      />

      {sheet && <DeckSharingSheet deck={deck} kind={sheet} onClose={() => setSheet(null)} />}

      {card && isEditOpen && (
        <StudyEditFactModal
          deckId={deck.id}
          fields={deck.fields}
          factId={card.fact_id}
          isOpen={isEditOpen}
          setIsOpen={setIsEditOpen}
          onSaved={() => {
            load(tagId)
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
