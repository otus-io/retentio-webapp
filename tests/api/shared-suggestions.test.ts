import { beforeEach, describe, expect, it, vi } from 'vitest'
import { request } from '@/utils/request'
import {
  acceptSharedSuggestions,
  dismissSharedSuggestions,
  getSharedFields,
  getSharedSuggestions,
  putSharedFields,
} from '@/api/shared-suggestions'

vi.mock('@/utils/request', () => ({ request: vi.fn() }))

const base = '/api/decks/d1/contributions/shared-d1/shared-suggestions'

describe('shared suggestions api', () => {
  beforeEach(() => {
    vi.mocked(request).mockReset()
  })

  it('reads and sets the suggestions switch', () => {
    getSharedFields('d1')
    expect(request).toHaveBeenLastCalledWith('/api/decks/d1/shared-fields')
    putSharedFields('d1', false)
    expect(request).toHaveBeenLastCalledWith('/api/decks/d1/shared-fields', {
      method: 'PUT',
      body: JSON.stringify({ suggestions: false }),
    })
  })

  it('pages the suggestions with an optional cursor and limit', () => {
    getSharedSuggestions('d1')
    expect(request).toHaveBeenLastCalledWith(base)
    getSharedSuggestions('d1', 'f1:word:audio', 10)
    expect(request).toHaveBeenLastCalledWith(`${base}?cursor=f1%3Aword%3Aaudio&limit=10`)
  })

  it('accepts and dismisses by scope', () => {
    accept()
    dismissSharedSuggestions('d1', { scope: 'all' })
    expect(request).toHaveBeenLastCalledWith(`${base}/dismiss`, {
      method: 'POST',
      body: JSON.stringify({ scope: 'all' }),
    })
  })
})

function accept() {
  acceptSharedSuggestions('d1', { scope: 'fact', fact_id: 'f1' })
  expect(request).toHaveBeenLastCalledWith(`${base}/accept`, {
    method: 'POST',
    body: JSON.stringify({ scope: 'fact', fact_id: 'f1' }),
  })
}
