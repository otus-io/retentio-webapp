import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  getSharedFields: vi.fn(),
  putSharedFields: vi.fn(),
  getSharedSuggestions: vi.fn(),
  acceptSharedSuggestions: vi.fn(),
  dismissSharedSuggestions: vi.fn(),
}))
vi.mock('@/api/shared-suggestions', () => api)

import {
  acceptSharedSuggestionsService,
  dismissSharedSuggestionsService,
  getSharedFieldsService,
  getSharedSuggestionsService,
  putSharedFieldsService,
} from '@/modules/shared-suggestions/shared-suggestions.service'

const calls = [
  ['getSharedFields', () => getSharedFieldsService('d1'), ['d1']],
  ['putSharedFields', () => putSharedFieldsService('d1', true), ['d1', true]],
  ['getSharedSuggestions', () => getSharedSuggestionsService('d1', 'c'), ['d1', 'c']],
  ['acceptSharedSuggestions', () => acceptSharedSuggestionsService('d1', { scope: 'all' }), ['d1', { scope: 'all' }]],
  ['dismissSharedSuggestions', () => dismissSharedSuggestionsService('d1', { scope: 'all' }), ['d1', { scope: 'all' }]],
] as const

describe('shared suggestions service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each(calls)('%s wraps success and failure', async (name, run, args) => {
    api[name].mockResolvedValueOnce({ data: { ok: 1 } })
    const ok = await run()
    expect(ok.success).toBe(true)
    expect(api[name]).toHaveBeenCalledWith(...args)

    api[name].mockRejectedValueOnce(new Error('boom'))
    const failed = await run()
    expect(failed.success).toBe(false)
  })
})
