import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const list = vi.fn()
const getAllDecksService = vi.hoisted(() => vi.fn())
const getCookie = vi.hoisted(() => vi.fn())

vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: getCookie }) }))
vi.mock('@/modules/decks/decks.service', () => ({ getAllDecksService }))
vi.mock('@/components/app/AppError', () => ({
  default: ({ error }: { error: string }) => <div data-testid="error">{error}</div>,
}))
vi.mock('@/components/decks/DecksList', () => ({
  default: (props: unknown) => {
    list(props)
    return null
  },
}))

import Page from '@/app/(default)/decks/page'

describe('My Decks page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getCookie.mockReturnValue(undefined)
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-26T20:00:00Z') })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("counts today's reviews in the time zone from the cookie", async () => {
    getCookie.mockReturnValue({ value: '480' })
    getAllDecksService.mockResolvedValueOnce({ success: true, data: { decks: [] } })
    render(await Page())
    expect(getCookie).toHaveBeenCalledWith('utc_offset')
    expect(getAllDecksService).toHaveBeenCalledWith(480)
    expect(list).toHaveBeenLastCalledWith({ data: [], utcOffset: 480, day: '2026-12-27' })
  })

  it('renders the decks without waiting for sharing badges', async () => {
    getAllDecksService.mockResolvedValueOnce({ success: true, data: { decks: [{ id: 'd1' }] } })
    render(await Page())
    expect(list).toHaveBeenLastCalledWith({ data: [{ id: 'd1' }], utcOffset: 0, day: '2026-12-26' })

    getAllDecksService.mockResolvedValueOnce({ success: true, data: {} })
    render(await Page())
    expect(list).toHaveBeenLastCalledWith({ data: [], utcOffset: 0, day: '2026-12-26' })
  })

  it('shows load errors', async () => {
    getAllDecksService.mockResolvedValueOnce({ success: false, message: 'boom' })
    const { getByTestId } = render(await Page())
    expect(getByTestId('error').textContent).toBe('boom')
  })
})
