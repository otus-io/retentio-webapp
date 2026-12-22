import { describe, expect, it } from 'vitest'
import { sharedAudioUrl, sharedItemId } from '@/modules/shared-suggestions/shared-suggestions.schema'

describe('shared suggestions schema helpers', () => {
  it('names the deck item', () => {
    expect(sharedItemId('d1')).toBe('shared-d1')
  })

  it('builds the same-origin audio url', () => {
    const url = sharedAudioUrl('d1', { fact_id: 'f1', label: 'Word 1' }, 'after')
    expect(url).toBe(
      '/backend/api/decks/d1/contributions/shared-d1/shared-suggestions/audio'
      + '?fact_id=f1&label=Word+1&aspect=audio&side=after',
    )
  })

  it('adds a revision so a reload cannot reuse a played clip', () => {
    const url = sharedAudioUrl('d1', { fact_id: 'f1', label: 'Word' }, 'before', '42')
    expect(url).toContain('side=before&rev=42')
  })
})
