import { beforeEach, describe, expect, it, vi } from 'vitest'

const services = vi.hoisted(() => ({
  getNextCardService: vi.fn(),
  getCardStatsService: vi.fn(),
  reviewCardService: vi.fn(),
  hideCardService: vi.fn(),
  deleteCardService: vi.fn(),
  getPostponePreviewService: vi.fn(),
  postponeReviewsService: vi.fn(),
}))

vi.mock('@/modules/cards/cards.service', () => services)

import {
  deleteCardAction,
  getNextCardAction,
  getPostponePreviewAction,
  hideCardAction,
  postponeReviewsAction,
  reviewCardAction,
} from '@/modules/cards/cards.action'

const stats = { due_cards: 3 }
const meta = { msg: 'ok', latest_review: 100 }

describe('cards actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getNextCardAction returns the card and stats', async () => {
    services.getNextCardService.mockResolvedValue({ success: true, data: { card: { id: 'c1' } }, meta })
    services.getCardStatsService.mockResolvedValue({ success: true, data: { stats } })
    expect(await getNextCardAction('d1', 'due', 't1')).toEqual({
      success: true,
      data: { card: { card: { id: 'c1' } }, stats, meta },
    })
    expect(services.getNextCardService).toHaveBeenCalledWith('d1', 'due', 't1')
    expect(services.getCardStatsService).toHaveBeenCalledWith('d1', 't1')
  })

  it('getNextCardAction tolerates missing stats', async () => {
    services.getNextCardService.mockResolvedValue({ success: true, data: {}, meta })
    services.getCardStatsService.mockResolvedValue({ success: false, message: 'x' })
    expect(await getNextCardAction('d1', 'due')).toEqual({ success: true, data: { card: {}, stats: null, meta } })
  })

  it('getNextCardAction treats the empty card array as no card', async () => {
    services.getNextCardService.mockResolvedValue({ success: true, data: { card: [] }, meta })
    services.getCardStatsService.mockResolvedValue({ success: true, data: { stats } })
    const state = await getNextCardAction('d1', 'due')
    expect(state).toEqual({ success: true, data: { card: { card: undefined }, stats, meta } })
  })

  it('getNextCardAction fails when the card request fails', async () => {
    services.getNextCardService.mockResolvedValue({ success: false, message: 'Deck not found' })
    services.getCardStatsService.mockResolvedValue({ success: true, data: { stats } })
    expect(await getNextCardAction('d1', 'due')).toEqual({ success: false, error: 'Deck not found' })
  })

  it('getPostponePreviewAction returns a preview worth showing, otherwise null', async () => {
    const option = (due: number) => ({ due_reviews: due, due_new: 0, oldest_due_days: 1 })
    const preview = { break_steps: 1, options: [option(9), option(3)] }
    services.getPostponePreviewService.mockResolvedValueOnce({ success: true, data: preview })
    expect(await getPostponePreviewAction('d1')).toEqual(preview)
    services.getPostponePreviewService.mockResolvedValueOnce({ success: false, message: 'x' })
    expect(await getPostponePreviewAction('d1')).toBeNull()
  })

  it.each([
    [{ success: true }, 'applied'],
    [{ success: false, status: 400 }, 'conflict'],
    [{ success: false, status: 409 }, 'conflict'],
    [{ success: false, status: 500 }, 'failed'],
  ])('postponeReviewsAction maps %o to %s', async (res, outcome) => {
    services.postponeReviewsService.mockResolvedValueOnce(res)
    expect(await postponeReviewsAction('d1', { steps: 1 })).toBe(outcome)
  })

  it.each([
    ['reviewCardAction', () => reviewCardAction({ deckId: 'd1', cardId: 'c1', interval: 60 }), services.reviewCardService],
    ['hideCardAction', () => hideCardAction({ deckId: 'd1', cardId: 'c1' }), services.hideCardService],
    ['deleteCardAction', () => deleteCardAction({ deckId: 'd1', cardId: 'c1' }), services.deleteCardService],
  ] as const)('%s reports success and failure', async (_, call, service) => {
    service.mockResolvedValueOnce({ success: true })
    expect(await call()).toEqual({ success: true })
    service.mockResolvedValueOnce({ success: false, message: 'nope' })
    expect(await call()).toEqual({ success: false, error: 'nope' })
  })
})
