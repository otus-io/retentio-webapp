import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const actions = vi.hoisted(() => ({
  getNextCardAction: vi.fn(),
  getStudyTagsAction: vi.fn(),
  reviewCardAction: vi.fn(),
  hideCardAction: vi.fn(),
  deleteCardAction: vi.fn(),
  getPostponePreviewAction: vi.fn(),
  postponeReviewsAction: vi.fn(),
}))
const toast = vi.hoisted(() => ({ warning: vi.fn() }))

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => values ? `${key}:${JSON.stringify(values)}` : key,
  useFormatter: () => ({ number: (v: number, o: { unit: string }) => `${v} ${o.unit}` }),
}))
vi.mock('@/modules/cards/cards.action', () => actions)
vi.mock('@/lib/ui', () => ({ showFailToast: vi.fn(), showSuccessToast: vi.fn(), showWarningToast: toast.warning }))
vi.mock('@/modules/deck-sharing/deck-sharing.action', () => ({ getDeckSharingStatusAction: async () => null }))
vi.mock('@/modules/quality/quality.action', () => ({ flagFactForRecheckAction: vi.fn() }))
vi.mock('@/components/app/AppButton', async () => ({ default: (await import('../../helpers/heroui')).AppButtonMock }))
vi.mock('@/components/app/AppSelect', async () => ({ default: (await import('../../helpers/heroui')).AppSelectMock }))
vi.mock('@/components/app/AppError', () => ({
  default: ({ error }: { error?: string | null }) => (error ? <div data-testid="error">{error}</div> : null),
}))
vi.mock('@/components/layout/LayoutPage', () => ({ default: ({ children }: { children: ReactNode }) => <main>{children}</main> }))
vi.mock('@/components/decks/DecksAction', () => ({
  default: ({ onOpenAutoplay }: { onOpenAutoplay: () => void }) => (
    <button type="button" onClick={onOpenAutoplay}>open-autoplay</button>
  ),
}))
vi.mock('@/components/facts/FactsAudioPlayButton', () => ({
  default: ({ mediaId, autoPlay, onAutoPlayDone }: { mediaId: string, autoPlay: boolean, onAutoPlayDone: () => void }) => (
    <button type="button" data-autoplay={autoPlay} onClick={onAutoPlayDone}>{`clip ${mediaId}`}</button>
  ),
}))
vi.mock('@/components/decks/DeckBadges', () => ({ default: () => null }))
vi.mock('@/components/decks/DeckSharingSheet', () => ({ default: () => null }))
vi.mock('@/components/study/StudyEditFactModal', () => ({
  default: ({ setIsOpen }: { setIsOpen: (v: boolean) => void }) => (
    <button type="button" onClick={() => setIsOpen(false)}>close-editor</button>
  ),
}))
vi.mock('@/components/study/StudyReportModal', () => ({ default: () => null }))

import StudySession from '@/components/study/StudySession'
import type { StudyMore } from '@/modules/cards/cards.schema'
import type { PostponePreview } from '@/modules/cards/postpone'
import type { Deck } from '@/modules/decks/decks.schema'

const HOUR = 3600
const DAY = 24 * HOUR
const NOW = new Date(2026, 0, 5, 9).getTime()
const nowSec = NOW / 1000

const deck = { id: 'd1', name: 'Spanish', fields: ['Word'], rate: 20 } as unknown as Deck
const tags = [{ id: 't1', name: 'Chapter 3', description: '' }] as never

const card = (id: string) => ({
  id,
  fact_id: `f-${id}`,
  template: [[0], [1]],
  last_review: nowSec - 2000,
  due_date: nowSec - 1000,
  hidden: false,
  created_at: 0,
  front: [{ text: `front ${id}` }],
  back: [{ text: `back ${id}` }],
})
const served = (id: string, meta: object = {}, next?: string) => ({
  success: true,
  data: {
    card: { card: card(id), next_card: next ? { ...card(next), urgency: 1 } : undefined },
    stats: { due_cards: 5 },
    meta: { latest_review: nowSec - 60, ...meta },
  },
})
const MORE: StudyMore = { unseen: 34, ahead: 12, seen: 30, deck_due: 0, deck_unseen: 84, next_due_in: 480 }
const nothingDue = (more: Partial<StudyMore> = {}, meta: object = {}) => ({
  success: true,
  data: {
    card: {},
    stats: { due_cards: 0 },
    meta: { latest_review: nowSec - 60, more: { ...MORE, ...more }, ...meta },
  },
})
const EMPTY = { success: true, data: { card: {}, stats: null, meta: {} } }

const suggested = { postpone_suggested: true, latest_review: nowSec - 4 * DAY }
/** Skipping `s` steps leaves 90 - 10 * s cards. */
const preview: PostponePreview = {
  latest_review: nowSec - 4 * DAY,
  queue_start: nowSec - 2 * DAY,
  step_hours: 12,
  break_steps: 7,
  max_steps: 8,
  options: Array.from({ length: 9 }, (_, s) => ({ due_reviews: 80 - 10 * s, due_new: 10, oldest_due_days: 1 })),
}

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => { items.set(k, v) },
  }
}

const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0) })
const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const click = async (text: string | RegExp) => {
  fireEvent.click(screen.getByText(text))
  await flush()
}
async function open(responses: unknown[], tagId?: string) {
  for (const r of responses) actions.getNextCardAction.mockResolvedValueOnce(r)
  render(<StudySession deck={deck} tags={tags} />)
  await flush()
  if (tagId) await pickTag(tagId)
}
async function pickTag(id: string) {
  fireEvent.change(screen.getByRole('combobox'), { target: { value: id } })
  await flush()
}
async function answer() {
  await click('show-answer')
  const slider = screen.getByLabelText('next-review')
  fireEvent.pointerDown(slider)
  fireEvent.mouseUp(slider)
  await flush()
}
const setVisibility = (state: string) => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state as DocumentVisibilityState)
  fireEvent(document, new Event('visibilitychange'))
}
async function leaveFor(ms: number) {
  setVisibility('hidden')
  vi.setSystemTime(Date.now() + ms)
  setVisibility('visible')
  await flush()
}
const modes = () => actions.getNextCardAction.mock.calls.map((c) => c[1])

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubGlobal('localStorage', memoryStorage())
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  actions.reviewCardAction.mockResolvedValue({ success: true })
  actions.hideCardAction.mockResolvedValue({ success: true })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('done screen', () => {
  it('opens without a celebration when nothing is due, and offers what to study next', async () => {
    await open([nothingDue()])
    expect(screen.getByText('done-title:{"name":"Spanish"}')).toBeTruthy()
    expect(screen.queryByText('done-goal')).toBeNull()
    expect(screen.queryByTestId('confetti')).toBeNull()
    expect(screen.queryByText('todays-due')).toBeNull()
    expect(screen.getByText('done-next-card:{"duration":"8 minute"}')).toBeTruthy()
    expect(screen.getByText('keep-reviewing')).toBeTruthy()
    expect(screen.queryByText('review-again')).toBeNull()
    expect(screen.queryByText(/^done-all-seen/)).toBeNull()
    const slider = screen.getByLabelText('learn-title') as HTMLInputElement
    expect([slider.min, slider.value, slider.max]).toEqual(['1', '10', '20'])
    expect(slider.getAttribute('aria-valuetext')).toBe('batch-progress:{"count":10,"total":20}')
  })

  it('celebrates once a day after the last due card', async () => {
    await open([served('a'), nothingDue(), served('b'), nothingDue()])
    await answer()
    expect(screen.getByText('done-goal')).toBeTruthy()
    expect(screen.getByTestId('confetti')).toBeTruthy()
    await pass(480_000)
    await click('continue')
    await answer()
    expect(screen.getByText('done-title:{"name":"Spanish"}')).toBeTruthy()
    expect(screen.queryByText('done-goal')).toBeNull()
  })

  it('replaces the choices with Continue once a card is due', async () => {
    await open([nothingDue({ next_due_in: 2 }), served('a')])
    expect(screen.queryByText('continue')).toBeNull()
    await pass(2000)
    expect(screen.queryByText('keep-reviewing')).toBeNull()
    expect(screen.queryByText(/^done-title/)).toBeNull()
    expect(screen.getByText('done-card-due:{"name":"Spanish"}')).toBeTruthy()
    await click('continue')
    expect(screen.getByText('front a')).toBeTruthy()
  })

  it('offers only the button for a single unseen card, and limits the scale to the unseen ones', async () => {
    await open([nothingDue({ unseen: 1 }), served('u'), nothingDue({ unseen: 4 })])
    expect(screen.queryByLabelText('learn-title')).toBeNull()
    await click('learn-button:{"count":1}')
    await answer()
    expect((screen.getByLabelText('learn-title') as HTMLInputElement).value).toBe('4')
  })

  it('says when every card was seen, and offers to review again', async () => {
    await open([nothingDue({ unseen: 0, ahead: 0 }), served('a')])
    expect(screen.getByText('done-all-seen:{"name":"Spanish"}')).toBeTruthy()
    expect(screen.queryByText(/^learn-button/)).toBeNull()
    await click('review-again')
    expect(modes()).toEqual(['due', 'again'])
    expect(screen.getByText('review-again')).toBeTruthy()
  })

  it.each([
    ['another round', { ahead: 0 }, 'review-again', 'secondary', 'primary'],
    ['reviewing ahead', {}, 'keep-reviewing', 'primary', 'secondary'],
  ])('weighs learning against %s', async (_, more, review, reviewVariant, learnVariant) => {
    await open([nothingDue(more)])
    expect(screen.getByText(review).dataset.variant).toBe(reviewVariant)
    expect(screen.getByText('learn-button:{"count":10}').dataset.variant).toBe(learnVariant)
  })

  it('makes learning the main choice when there is nothing to review', async () => {
    await open([nothingDue({ ahead: 0, seen: 0 })])
    expect(screen.queryByText('review-again')).toBeNull()
    expect(screen.queryByText('keep-reviewing')).toBeNull()
    expect(screen.getByText('learn-button:{"count":10}')).toBeTruthy()
  })

  it('refreshes the tags when the filter opens', async () => {
    await open([nothingDue()])
    const openFilter = async () => {
      const filter = screen.getByRole('combobox')
      fireEvent.focus(filter)
      fireEvent.blur(filter)
      await flush()
    }
    actions.getStudyTagsAction.mockResolvedValueOnce([{ id: 't2', name: 'Chapter 4', description: '' }])
    await openFilter()
    expect(actions.getStudyTagsAction).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Chapter 4')).toBeTruthy()

    // A failed request keeps the known tags.
    actions.getStudyTagsAction.mockResolvedValueOnce([])
    await openFilter()
    actions.getStudyTagsAction.mockRejectedValueOnce(new Error('offline'))
    await openFilter()
    expect(screen.getByText('Chapter 4')).toBeTruthy()
  })

  it('leads from a tag to the rest of the deck', async () => {
    await open([served('a'), nothingDue({ deck_due: 45 }), served('b')], 't1')
    expect(screen.getByText('done-title:{"name":"Chapter 3"}')).toBeTruthy()
    await click('rest-due:{"count":45}')
    expect(actions.getNextCardAction).toHaveBeenLastCalledWith('d1', 'due', undefined)
  })

  it('mentions unseen cards elsewhere only when the tag has none left', async () => {
    await open([served('a'), nothingDue({ unseen: 0 }), nothingDue({ unseen: 3 })], 't1')
    expect(screen.getByText('rest-unseen:{"count":84}')).toBeTruthy()
    await pass(480_000)
    await click('continue')
    expect(screen.queryByText(/^rest-/)).toBeNull()
  })

  it('updates in the background when the user comes back, keeping the chosen number', async () => {
    await open([nothingDue(), nothingDue({ unseen: 15 })])
    fireEvent.change(screen.getByLabelText('learn-title'), { target: { value: '18' } })
    await leaveFor(1000)
    const slider = screen.getByLabelText('learn-title') as HTMLInputElement
    expect([slider.value, slider.max]).toEqual(['15', '15'])
    actions.getNextCardAction.mockRejectedValueOnce(new Error('offline'))
    await leaveFor(1000)
    expect(screen.getByText('keep-reviewing')).toBeTruthy()
    expect(screen.queryByTestId('error')).toBeNull()
    actions.getNextCardAction.mockResolvedValueOnce(served('a'))
    await leaveFor(1000)
    expect(screen.getByText('continue')).toBeTruthy()
  })

  it('shows the empty message when the cards are gone on return', async () => {
    await open([nothingDue(), EMPTY])
    await leaveFor(1000)
    expect(screen.getByText('caught-up-title')).toBeTruthy()
  })

  it('drops an update that arrives after the user moved on', async () => {
    await open([nothingDue()])
    let resolve!: (v: unknown) => void
    actions.getNextCardAction.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    await leaveFor(1000)
    actions.getNextCardAction.mockResolvedValueOnce(served('a'))
    await click('keep-reviewing')
    await act(async () => resolve(nothingDue()))
    expect(screen.getByText('front a')).toBeTruthy()
    expect(screen.queryByText(/^done-title/)).toBeNull()
  })

  it('shows a suggested postpone on return, and drops a preview the user did not wait for', async () => {
    await open([nothingDue(), nothingDue({}, suggested), nothingDue({}, suggested), served('a')])
    let resolve!: (v: unknown) => void
    actions.getPostponePreviewAction.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    await leaveFor(1000)
    actions.getPostponePreviewAction.mockResolvedValue(preview)
    await leaveFor(1000)
    await act(async () => resolve(null))
    expect(screen.getByText('postpone-heading')).toBeTruthy()
    // Every card stays due: nothing is sent, but the done screen behind the prompt is loaded again.
    fireEvent.change(screen.getByLabelText('postpone-slider'), { target: { value: '8' } })
    await click('postpone-apply:{"count":90}')
    expect(actions.postponeReviewsAction).not.toHaveBeenCalled()
    expect(screen.getByText('front a')).toBeTruthy()
  })
})

describe('studying more', () => {
  it('learns the chosen number of unseen cards, not counting hidden ones', async () => {
    await open([nothingDue(), served('u1', {}, 'u2'), served('u2', {}, 'u3'), served('u3', {}, 'u4'), nothingDue()])
    fireEvent.change(screen.getByLabelText('learn-title'), { target: { value: '2' } })
    await click('learn-button:{"count":2}')
    expect(screen.getByText('batch-progress:{"count":0,"total":2}')).toBeTruthy()
    expect(screen.queryByText('todays-due')).toBeNull()
    await click('hide-card')
    expect(screen.getByText('batch-progress:{"count":0,"total":2}')).toBeTruthy()
    await answer()
    expect(screen.getByText('batch-progress:{"count":1,"total":2}')).toBeTruthy()
    await answer()
    expect(modes()).toEqual(['due', 'unseen', 'unseen', 'unseen', 'due'])
    expect(screen.queryByText('front u4')).toBeNull()
    expect(screen.queryByText('done-goal')).toBeNull()
  })

  it('returns to the due cards when none are left to review ahead', async () => {
    await open([nothingDue(), served('a'), EMPTY, nothingDue({ ahead: 0 })])
    await click('keep-reviewing')
    expect(screen.queryByText(/^batch-progress/)).toBeNull()
    await answer()
    expect(modes()).toEqual(['due', 'ahead', 'ahead', 'due'])
    expect(screen.getByText('review-again')).toBeTruthy()
  })

  it('stops on request and starts a new due count', async () => {
    await open([nothingDue(), served('a'), served('b')])
    await click('keep-reviewing')
    await click('stop')
    expect(modes()).toEqual(['due', 'ahead', 'due'])
    expect(screen.getByText('due-progress:{"cleared":0,"target":5,"percent":"0%"}')).toBeTruthy()
  })

  it('ends after 12 hours away, not after a short switch', async () => {
    await open([nothingDue(), served('a'), served('b')])
    await click('keep-reviewing')
    await leaveFor(12 * HOUR * 1000 - 1)
    expect(modes()).toEqual(['due', 'ahead'])
    await leaveFor(12 * HOUR * 1000)
    expect(modes()).toEqual(['due', 'ahead', 'due'])
  })

  it('keeps the card while its fact is being edited, and returns to the due cards after', async () => {
    await open([nothingDue(), served('a'), served('b')])
    await click('keep-reviewing')
    await click('edit-fact')
    await leaveFor(12 * HOUR * 1000)
    expect(screen.getByText('close-editor')).toBeTruthy()
    expect(modes()).toEqual(['due', 'ahead'])
    // A short switch afterwards does not hide the long one.
    await leaveFor(1000)
    await click('close-editor')
    expect(modes()).toEqual(['due', 'ahead', 'due'])
  })

  it('ignores an answer that finishes after the user came back to the due cards', async () => {
    await open([nothingDue(), served('a')])
    await click('keep-reviewing')
    let resolve!: (v: unknown) => void
    actions.reviewCardAction.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    await answer()
    actions.getNextCardAction.mockResolvedValueOnce(served('b'))
    await leaveFor(DAY * 1000)
    await act(async () => resolve({ success: true }))
    expect(modes()).toEqual(['due', 'ahead', 'due'])
    expect(screen.getByText('front b')).toBeTruthy()
  })

  it('retries a failed load in the same mode', async () => {
    await open([nothingDue(), { success: false, error: 'boom' }, served('a')])
    await click('keep-reviewing')
    expect(screen.getByTestId('error').textContent).toBe('boom')
    await click('common.retry')
    expect(modes()).toEqual(['due', 'ahead', 'ahead'])
  })
})

describe('postpone prompt', () => {
  it('comes before the first card and postpones to the chosen number', async () => {
    actions.getPostponePreviewAction.mockResolvedValue(preview)
    actions.postponeReviewsAction.mockResolvedValue('applied')
    await open([served('a', suggested), served('b', suggested)])
    expect(screen.queryByText('front a')).toBeNull()
    expect(screen.getByText('postpone-summary:{"days":3,"count":90}')).toBeTruthy()
    // Starts at the whole break.
    expect(screen.getByTestId('postpone-due').textContent).toBe('20')
    fireEvent.change(screen.getByLabelText('postpone-slider'), { target: { value: '0' } })
    expect(screen.getByTestId('postpone-due').textContent).toBe('10')
    expect(screen.getByText('postpone-split:{"reviews":0,"unseen":10}')).toBeTruthy()
    await click('postpone-apply:{"count":10}')
    expect(actions.postponeReviewsAction).toHaveBeenCalledWith('d1', {
      steps: 8, latest_review: preview.latest_review, queue_start: preview.queue_start,
    })
    // Not offered again that day, though still suggested.
    expect(screen.getByText('front b')).toBeTruthy()
    expect(actions.getPostponePreviewAction).toHaveBeenCalledTimes(1)
  })

  it('leaves out new cards without a queue, and names the tag', async () => {
    actions.getPostponePreviewAction.mockResolvedValue({
      ...preview,
      queue_start: null,
      options: preview.options.map((o) => ({ ...o, due_new: 0 })),
    })
    actions.postponeReviewsAction.mockResolvedValue('applied')
    await open([served('a', suggested), served('b', suggested), served('c', suggested)], 't1')
    expect(screen.getByText('postpone-summary:{"days":3,"count":80}')).toBeTruthy()
    expect(screen.getByText('postpone-whole-deck:{"tag":"Chapter 3"}')).toBeTruthy()
    expect(screen.queryByText(/^postpone-split/)).toBeNull()
    await click('postpone-apply:{"count":10}')
    expect(actions.postponeReviewsAction).toHaveBeenCalledWith('d1', {
      steps: 7, latest_review: preview.latest_review,
    })
  })

  it('shows the card without a request when every card stays due', async () => {
    actions.getPostponePreviewAction.mockResolvedValue(preview)
    await open([served('a', suggested)])
    fireEvent.change(screen.getByLabelText('postpone-slider'), { target: { value: '8' } })
    await click('postpone-apply:{"count":90}')
    expect(screen.getByText('front a')).toBeTruthy()
    expect(actions.getNextCardAction).toHaveBeenCalledTimes(1)
  })

  it('stays open after a failure, and loads the deck again when declined then', async () => {
    actions.getPostponePreviewAction.mockResolvedValue(preview)
    actions.postponeReviewsAction.mockRejectedValue(new Error('offline'))
    await open([served('a', suggested), served('b')])
    await click('postpone-apply:{"count":20}')
    expect(screen.getByTestId('error').textContent).toBe('postpone-failed')
    fireEvent.change(screen.getByLabelText('postpone-slider'), { target: { value: '8' } })
    await click('postpone-apply:{"count":90}')
    expect(screen.queryByTestId('error')).toBeNull()
    expect(screen.getByText('front b')).toBeTruthy()
  })

  it('offers a new preview after a conflict', async () => {
    actions.getPostponePreviewAction
      .mockResolvedValueOnce(preview)
      .mockResolvedValue({ ...preview, break_steps: 6 })
    actions.postponeReviewsAction.mockResolvedValue('conflict')
    await open([served('a', suggested), served('b', suggested)])
    await click('postpone-apply:{"count":20}')
    // The new preview starts at its own break.
    expect(screen.getByTestId('postpone-due').textContent).toBe('30')
    expect(screen.queryByText('front b')).toBeNull()
    expect(toast.warning).toHaveBeenCalledExactlyOnceWith('postpone-conflict')
  })

  it.each([['is not suggested any more', preview], ['has nothing left to choose', null]])(
    'says so when a postpone is refused and another %s', async (_, after) => {
      actions.getPostponePreviewAction.mockResolvedValueOnce(preview).mockResolvedValue(after)
      actions.postponeReviewsAction.mockResolvedValue('conflict')
      await open([served('a', suggested), served('b')])
      await click('postpone-apply:{"count":20}')
      expect(screen.getByText('front b')).toBeTruthy()
      expect(toast.warning).toHaveBeenCalledExactlyOnceWith('postpone-conflict')
    },
  )

  it('shows no prompt when the break ended elsewhere before a preview could load', async () => {
    actions.getPostponePreviewAction.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({
      ...preview, latest_review: nowSec - DAY, break_steps: 2, max_steps: 2, options: preview.options.slice(0, 3),
    })
    await open([served('a', suggested)])
    await leaveFor(1000)
    await leaveFor(1000)
    expect(screen.queryByText('postpone-heading')).toBeNull()
    expect(screen.getByText('front a')).toBeTruthy()
    // The second return does not ask again.
    expect(actions.getPostponePreviewAction).toHaveBeenCalledTimes(2)
  })

  it('closes quietly when a retry with other steps finds the first try applied', async () => {
    actions.getPostponePreviewAction.mockResolvedValueOnce(preview)
    actions.postponeReviewsAction.mockRejectedValueOnce(new Error('offline')).mockResolvedValue('conflict')
    await open([served('a', suggested), served('b')])
    await click('postpone-apply:{"count":20}')
    const [, first] = actions.postponeReviewsAction.mock.calls[0]
    actions.getPostponePreviewAction.mockResolvedValue({
      ...preview, latest_review: preview.latest_review! + first.steps * 12 * HOUR,
    })
    fireEvent.change(screen.getByLabelText('postpone-slider'), { target: { value: '7' } })
    await act(async () => fireEvent.click(screen.getByText(/^postpone-apply/)))
    expect(actions.postponeReviewsAction.mock.calls[1][1].steps).not.toBe(first.steps)
    expect(screen.getByText('front b')).toBeTruthy()
    expect(toast.warning).not.toHaveBeenCalled()
  })

  it('does not take a refused retry for applied when the deck cannot be checked', async () => {
    actions.getPostponePreviewAction.mockResolvedValueOnce(preview).mockRejectedValue(new Error('offline'))
    actions.postponeReviewsAction.mockRejectedValueOnce(new Error('offline')).mockResolvedValue('conflict')
    await open([served('a', suggested), served('b')])
    await click('postpone-apply:{"count":20}')
    await click('postpone-apply:{"count":20}')
    expect(screen.getByText('front b')).toBeTruthy()
    expect(toast.warning).toHaveBeenCalledExactlyOnceWith('postpone-conflict')
  })

  it('does not offer a postpone again that a later preview shows as applied', async () => {
    actions.getPostponePreviewAction.mockResolvedValueOnce(preview).mockRejectedValueOnce(new Error('offline'))
    actions.postponeReviewsAction.mockRejectedValueOnce(new Error('offline')).mockResolvedValue('conflict')
    await open([served('a', suggested), served('b', suggested)])
    await click('postpone-apply:{"count":20}')
    const [, first] = actions.postponeReviewsAction.mock.calls[0]
    actions.getPostponePreviewAction.mockResolvedValue({
      ...preview, latest_review: preview.latest_review! + first.steps * 12 * HOUR,
    })
    await click('postpone-apply:{"count":20}')
    expect(actions.getPostponePreviewAction).toHaveBeenCalledTimes(3)
    expect(screen.getByText('front b')).toBeTruthy()
    expect(screen.queryByText('postpone-heading')).toBeNull()
  })

  it('closes quietly when the postpone was applied and nothing is left to choose', async () => {
    actions.getPostponePreviewAction.mockResolvedValueOnce(preview)
    actions.postponeReviewsAction.mockRejectedValueOnce(new Error('offline')).mockResolvedValue('conflict')
    await open([served('a', suggested), served('b')])
    await click('postpone-apply:{"count":20}')
    const [, { steps }] = actions.postponeReviewsAction.mock.calls[0]
    actions.getPostponePreviewAction.mockResolvedValue({
      ...preview,
      latest_review: preview.latest_review! + steps * 12 * HOUR,
      break_steps: 0,
      max_steps: 0,
      options: [preview.options[steps]],
    })
    await click('postpone-apply:{"count":20}')
    expect(screen.getByText('front b')).toBeTruthy()
    expect(toast.warning).not.toHaveBeenCalled()
  })

  it('does not take a later break for an earlier refused postpone', async () => {
    const before = { ...preview, queue_start: null }
    actions.getPostponePreviewAction.mockResolvedValueOnce(before).mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ ...before, latest_review: nowSec, options: before.options.slice(4).concat(before.options.slice(5)) })
    actions.postponeReviewsAction.mockResolvedValue('conflict')
    await open([served('a', suggested), served('b'), served('c', suggested)])
    fireEvent.change(screen.getByLabelText('postpone-slider'), { target: { value: '0' } })
    await act(async () => fireEvent.click(screen.getByText(/^postpone-apply/)))
    expect(actions.postponeReviewsAction.mock.calls[0][1].steps).toBe(8)
    expect(screen.getByText('front b')).toBeTruthy()
    await leaveFor(4 * DAY * 1000)
    expect(screen.getByText('postpone-heading')).toBeTruthy()
  })

  it('closes after a conflict when the postpone had been applied before', async () => {
    actions.getPostponePreviewAction.mockResolvedValueOnce(preview).mockResolvedValueOnce({
      ...preview, latest_review: preview.latest_review! + 7 * 12 * HOUR,
    })
    actions.postponeReviewsAction.mockResolvedValue('conflict')
    await open([served('a', suggested), served('b', suggested)])
    await click('postpone-apply:{"count":20}')
    expect(screen.getByText('front b')).toBeTruthy()
    expect(toast.warning).not.toHaveBeenCalled()
  })

  it('tries a failed preview again on return, unless a card was answered', async () => {
    actions.getPostponePreviewAction.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(null)
    await open([served('a', suggested), served('b', suggested)])
    expect(screen.getByText('front a')).toBeTruthy()
    await leaveFor(1000)
    expect(actions.getPostponePreviewAction).toHaveBeenCalledTimes(2)
    expect(screen.getByText('front a')).toBeTruthy()
    await answer()
    await leaveFor(1000)
    expect(actions.getPostponePreviewAction).toHaveBeenCalledTimes(2)
  })

  it('keeps trying a failed preview when an older one finishes after it', async () => {
    let resolve!: (v: unknown) => void
    actions.getPostponePreviewAction
      .mockReturnValueOnce(new Promise((r) => { resolve = r }))
      .mockResolvedValueOnce(null)
      .mockResolvedValue(preview)
    await open([nothingDue(), nothingDue({}, suggested), served('b', suggested)])
    await leaveFor(1000)
    await pickTag('t1')
    await act(async () => resolve(preview))
    expect(screen.getByText('front b')).toBeTruthy()
    await leaveFor(1000)
    expect(actions.getPostponePreviewAction).toHaveBeenCalledTimes(3)
    expect(screen.getByText('postpone-heading')).toBeTruthy()
  })

  it('loads the card again after three days away, with the prompt or a retry', async () => {
    await open([served('a')])
    await leaveFor(2 * DAY * 1000)
    expect(actions.getNextCardAction).toHaveBeenCalledTimes(1)
    actions.getNextCardAction.mockRejectedValueOnce(new Error('offline'))
    await leaveFor(DAY * 1000)
    expect(screen.queryByText('front a')).toBeNull()
    expect(screen.getByTestId('error').textContent).toBe('offline')
    actions.getNextCardAction.mockResolvedValueOnce(served('b', suggested))
    actions.getPostponePreviewAction.mockResolvedValue(preview)
    await click('common.retry')
    expect(screen.getByText('postpone-heading')).toBeTruthy()
  })

  it('ignores a slow load and a retried preview once the user has moved on', async () => {
    let resolveLoad!: (v: unknown) => void
    actions.getNextCardAction.mockReturnValueOnce(new Promise((r) => { resolveLoad = r }))
    render(<StudySession deck={deck} tags={tags} />)
    actions.getNextCardAction.mockResolvedValueOnce(served('b', suggested))
    actions.getPostponePreviewAction.mockResolvedValueOnce(null)
    await pickTag('t1')
    await act(async () => resolveLoad(served('a')))
    expect(screen.queryByText('front a')).toBeNull()

    let resolvePreview!: (v: unknown) => void
    actions.getPostponePreviewAction.mockReturnValueOnce(new Promise((r) => { resolvePreview = r }))
    await leaveFor(1000)
    actions.getNextCardAction.mockResolvedValueOnce(served('c'))
    await answer()
    await act(async () => resolvePreview(preview))
    expect(screen.getByText('front c')).toBeTruthy()
    expect(screen.queryByText('postpone-heading')).toBeNull()
  })

  it('checks a deck never reviewed again three days after it was loaded', async () => {
    const meta = { latest_review: undefined }
    await open([served('a', meta), served('b', meta)])
    await leaveFor(3 * DAY * 1000 - 1000)
    expect(screen.getByText('front a')).toBeTruthy()
    await leaveFor(1000)
    expect(screen.getByText('front b')).toBeTruthy()
  })

  it('drops a preview that arrives after three days away', async () => {
    let resolve!: (v: unknown) => void
    actions.getPostponePreviewAction.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    await open([served('a', { postpone_suggested: true })])
    actions.getNextCardAction.mockResolvedValueOnce(served('b', { latest_review: nowSec + 3 * DAY }))
    await leaveFor(3 * DAY * 1000)
    await act(async () => resolve(preview))
    expect(screen.getByText('front b')).toBeTruthy()
  })
})

describe('review again count', () => {
  const count = (reviewed: number, total: number) => `review-again-progress:${JSON.stringify({ count: reviewed, total })}`
  const unseen = (id: string) => {
    const response = served(id)
    response.data.card.card = { ...card(id), last_review: nowSec - 1, due_date: nowSec }
    return response
  }
  async function reviewAgain(seen: number, ...responses: unknown[]) {
    await open([nothingDue({ unseen: 0, ahead: 0, seen }), ...responses])
    await click('review-again')
  }
  async function remove(item: 'hide-card' | 'delete-card') {
    fireEvent.click(screen.getByRole('button', { name: item }))
    await flush()
    if (item === 'delete-card') {
      fireEvent.click(screen.getAllByRole('button', { name: item }).at(-1) as HTMLElement)
      await flush()
    }
  }

  it('counts each card once, and says when all have come up', async () => {
    await reviewAgain(2, served('a'), served('a'), served('b'), served('a'))
    expect(screen.getByText(count(0, 2))).toBeTruthy()
    await answer()
    await answer()
    expect(screen.getByText(count(1, 2))).toBeTruthy()
    await answer()
    expect(screen.getByText('review-again-all:{"count":2}')).toBeTruthy()
    expect(screen.queryByText(/^review-again-progress/)).toBeNull()
  })

  it('adds a card never reviewed to the total, and starts over on the next round', async () => {
    await reviewAgain(2, unseen('u'), served('a'), nothingDue({ unseen: 0, ahead: 0, seen: 2 }), served('b'))
    await answer()
    expect(screen.getByText(count(1, 3))).toBeTruthy()
    await click('stop')
    await click('review-again')
    expect(screen.getByText(count(0, 2))).toBeTruthy()
  })

  it.each(['hide-card', 'delete-card'] as const)('takes a card off the count on %s', async (item) => {
    actions.deleteCardAction.mockResolvedValue({ success: true })
    await reviewAgain(3, served('a'), served('a'), served('b'))
    await answer()
    await remove(item)
    expect(screen.getByText(count(0, 2))).toBeTruthy()
  })
})

describe('audio autoplay', () => {
  const clip = (field: string, id: string) => ({ field, audio: `https://x/api/media/${id}` })
  const audioCard = () => {
    const response = served('a')
    response.data.card.card = {
      ...card('a'),
      front: [clip('Word', 'w'), clip('Note', 'n')],
      back: [clip('Meaning', 'm')],
    }
    return response
  }
  const playing = () => screen.queryAllByText(/^clip /).filter((e) => e.dataset.autoplay === 'true')
    .map((e) => e.textContent)

  async function openWithColumns(columns: string[]) {
    localStorage.setItem('audio_autoplay_columns_d1', JSON.stringify(columns))
    await open([audioCard()])
  }

  it('plays the ticked columns of the visible side one after another', async () => {
    await openWithColumns(['Word', 'Note', 'Meaning'])
    expect(playing()).toEqual(['clip w'])
    await click('clip w')
    expect(playing()).toEqual(['clip n'])
    await click('show-answer')
    expect(playing()).toEqual(['clip m'])
  })

  it('plays nothing by default, and saves the columns switched on', async () => {
    vi.stubGlobal('Audio', class { play = async () => {} })
    await open([audioCard()])
    expect(playing()).toEqual([])
    await click('open-autoplay')
    // Silent while the dialog covers the card.
    fireEvent.click(screen.getByRole('switch', { name: 'Word' }))
    await flush()
    expect(playing()).toEqual([])
    await click('close')
    expect(playing()).toEqual(['clip w'])
    expect(localStorage.getItem('audio_autoplay_columns_d1')).toBe('["Word"]')

    await click('open-autoplay')
    fireEvent.click(screen.getByRole('switch', { name: 'Word' }))
    await click('close')
    expect(playing()).toEqual([])
  })
})
