import { getPostponePreviewAction, type PostponeOutcome, postponeReviewsAction } from '@/modules/cards/cards.action'
import type { NextCardMeta } from '@/modules/cards/cards.schema'
import { isPostponeApplied, isPostponeBreak, parsePostponePreview, type PostponePreview } from '@/modules/cards/postpone'
import { isLoggedToday, localDay, logToday } from '@/lib/daily-log'
import { useRef } from 'react'

const nowSec = () => Math.floor(Date.now() / 1000)

/** Decides when a study session offers to postpone reviews. All of it is bookkeeping, so nothing here renders. */
export function usePostponeOffer(deckId: string) {
  /** Latest review of the deck (Unix seconds) as far as this page knows. */
  const latestReview = useRef<number | null>(null)
  /** Last load that could offer the prompt; stands in for `latestReview` in a deck never reviewed. */
  const loadedAt = useRef<number | null>(null)
  /** Local day on which the card was last loaded after a break; returning again that day keeps the card. */
  const breakCheckedOn = useRef<string | null>(null)
  /** The next load that succeeds offers the prompt. */
  const offerOnLoad = useRef(true)
  /** Suggested, but the preview could not be loaded, so the next return tries again. */
  const offerPending = useRef(false)
  /** Previews requested so far; one that is no longer the latest changes nothing. */
  const previewSeq = useRef(0)
  /** Requests that may have been applied, e.g. when a response was lost. The next preview tells. */
  const unconfirmed = useRef<{ preview: PostponePreview, steps: number }[]>([])

  function recordAnswer() {
    unconfirmed.current = []
    logToday('postpone-answered', deckId)
  }

  /** Whether `after` shows that one of the unconfirmed requests was applied; settles them all. */
  function wasApplied(after: PostponePreview): boolean {
    const sent = unconfirmed.current
    unconfirmed.current = []
    return sent.some((s) => isPostponeApplied(s.preview, s.steps, after))
  }

  /** The preview to prompt with, or null. Any error only skips the prompt. */
  async function loadPreview(): Promise<PostponePreview | null> {
    offerPending.current = false
    if (isLoggedToday('postpone-answered', deckId)) return null
    const seq = ++previewSeq.current
    const loaded = await getPostponePreviewAction(deckId).catch(() => null)
    if (seq !== previewSeq.current) return null
    if (loaded && wasApplied(loaded)) {
      recordAnswer()
      return null
    }
    const preview = loaded && parsePostponePreview(loaded)
    offerPending.current = preview === null
    return preview
  }

  return {
    loadPreview,

    requestOffer() {
      offerOnLoad.current = true
    },

    /** Takes the `meta` of a loaded card; returns the preview when the prompt should show. */
    async handleLoaded(meta: NextCardMeta): Promise<PostponePreview | null> {
      latestReview.current = meta.latest_review ?? latestReview.current
      if (!offerOnLoad.current) return null
      offerOnLoad.current = false
      offerPending.current = false
      loadedAt.current = nowSec()
      if (isPostponeBreak(latestReview.current, nowSec())) breakCheckedOn.current = localDay()
      if (meta.postpone_suggested) return loadPreview()
      unconfirmed.current = []
      return null
    },

    /** The break is over, and the backlog may be small enough by now. */
    handleReviewed() {
      offerPending.current = false
      latestReview.current = nowSec()
    },

    /** What to do when the user comes back to the page. */
    checkReturn(): 'reload' | 'offer' | null {
      const since = latestReview.current ?? loadedAt.current
      if (isPostponeBreak(since, nowSec()) && breakCheckedOn.current !== localDay()) return 'reload'
      return offerPending.current ? 'offer' : null
    },

    async apply(preview: PostponePreview, steps: number): Promise<PostponeOutcome> {
      let outcome = await postponeReviewsAction(deckId, {
        steps,
        latest_review: preview.latest_review ?? undefined,
        queue_start: preview.queue_start ?? undefined,
      }).catch(() => 'failed' as const)
      if (outcome !== 'applied') unconfirmed.current.push({ preview, steps })
      if (outcome === 'conflict') {
        const after = await getPostponePreviewAction(deckId).catch(() => null)
        if (after && wasApplied(after)) outcome = 'applied'
      }
      if (outcome === 'applied') recordAnswer()
      return outcome
    },

    /** Returns true when an earlier request may have moved the cards, so they must be loaded again. */
    decline(): boolean {
      const isOutdated = unconfirmed.current.length > 0
      recordAnswer()
      return isOutdated
    },
  }
}
