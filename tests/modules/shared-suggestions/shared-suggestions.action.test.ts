import { beforeEach, describe, expect, it, vi } from 'vitest'

const services = vi.hoisted(() => ({
  getSharedFieldsService: vi.fn(),
  putSharedFieldsService: vi.fn(),
  getSharedSuggestionsService: vi.fn(),
  acceptSharedSuggestionsService: vi.fn(),
  dismissSharedSuggestionsService: vi.fn(),
}))
const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock('@/modules/shared-suggestions/shared-suggestions.service', () => services)
vi.mock('next/cache', () => ({ revalidatePath }))

import {
  acceptSharedSuggestionsAction,
  dismissSharedSuggestionsAction,
  getSharedFieldsAction,
  getSharedSuggestionsAction,
  setSharedSuggestionsAction,
} from '@/modules/shared-suggestions/shared-suggestions.action'

const fail = { success: false, message: 'nope' }
const ok = (data: unknown) => ({ success: true, data })

describe('shared suggestions actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads and sets the switch', async () => {
    services.getSharedFieldsService.mockResolvedValue(ok({ suggestions: true }))
    expect(await getSharedFieldsAction('d1')).toEqual({ success: true, data: true })
    services.getSharedFieldsService.mockResolvedValue(fail)
    expect(await getSharedFieldsAction('d1')).toEqual({ success: false, error: 'nope' })

    services.putSharedFieldsService.mockResolvedValue(ok({ suggestions: false }))
    expect(await setSharedSuggestionsAction('d1', false)).toEqual({ success: true, data: false })
    expect(services.putSharedFieldsService).toHaveBeenCalledWith('d1', false)
    services.putSharedFieldsService.mockResolvedValue(fail)
    expect(await setSharedSuggestionsAction('d1', true)).toEqual({ success: false, error: 'nope' })
  })

  it('pages suggestions', async () => {
    const page = { summary: {}, items: [] }
    services.getSharedSuggestionsService.mockResolvedValue(ok(page))
    expect(await getSharedSuggestionsAction('d1', 'c')).toEqual({ success: true, data: page })
    expect(services.getSharedSuggestionsService).toHaveBeenCalledWith('d1', 'c')
    services.getSharedSuggestionsService.mockResolvedValue(fail)
    expect(await getSharedSuggestionsAction('d1')).toEqual({ success: false, error: 'nope' })
  })

  it('refreshes the deck list after an accept, but not after a failure', async () => {
    const result = { accepted: [], refreshed: [], withdrawn: [], failed: [] }
    services.acceptSharedSuggestionsService.mockResolvedValue(ok(result))
    expect(await acceptSharedSuggestionsAction('d1', { scope: 'all' })).toEqual({ success: true, data: result })
    expect(revalidatePath).toHaveBeenCalledWith('/decks')
    revalidatePath.mockClear()
    services.acceptSharedSuggestionsService.mockResolvedValue(fail)
    expect(await acceptSharedSuggestionsAction('d1', { scope: 'all' })).toEqual({ success: false, error: 'nope' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('returns how many were dismissed', async () => {
    services.dismissSharedSuggestionsService.mockResolvedValue(ok({ dismissed: 3 }))
    expect(await dismissSharedSuggestionsAction('d1', { scope: 'all' })).toEqual({ success: true, data: 3 })
    services.dismissSharedSuggestionsService.mockResolvedValue(fail)
    expect(await dismissSharedSuggestionsAction('d1', { scope: 'all' })).toEqual({ success: false, error: 'nope' })
  })
})
