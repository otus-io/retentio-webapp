import { describe, expect, it } from 'vitest'
import {
  countsAsSignOff,
  humanVerifiedIndexes,
  mergeQualityEntries,
  scoreableAspects,
} from '@/modules/quality/quality.schema'

describe('scoreableAspects', () => {
  it('lists non-empty text and audio', () => {
    expect(scoreableAspects({ text: 'a', audio: 'm1' })).toEqual(['text', 'audio'])
    expect(scoreableAspects({ text: '  ', image: 'i' })).toEqual([])
    expect(scoreableAspects(undefined)).toEqual([])
  })
})

describe('mergeQualityEntries', () => {
  const human = { score: 10, model: 'human' }

  it('signs off checked columns and keeps non-human scores', () => {
    const merged = mergeQualityEntries(
      {
        fact_id: 'f1',
        updated_at: '',
        entries: { 0: { audio: { score: 2, model: 'elevenlabs' } } },
      },
      [{ text: 'hola', audio: 'a1' }, { text: 'hello' }],
      new Set([1]),
      new Set([0, 1]),
    )
    expect(merged).toEqual({
      0: { audio: { score: 2, model: 'elevenlabs' } },
      1: { text: human },
    })
  })

  it('replaces scores on a checked column with human sign-offs', () => {
    const merged = mergeQualityEntries(
      { fact_id: 'f1', updated_at: '', entries: { 0: { text: { score: 1, model: 'claude' } } } },
      [{ text: 'hola' }],
      new Set([0]),
      new Set([0]),
    )
    expect(merged).toEqual({ 0: { text: human } })
  })

  it('re-signs a checked column afresh so the server stamps the caller', () => {
    const signed = { ...human, by: 'author', fingerprint: 'fp' }
    const merged = mergeQualityEntries(
      { fact_id: 'f1', updated_at: '', entries: { 0: { text: signed } } },
      [{ text: 'hola', audio: 'a1' }],
      new Set([0]),
      new Set([0]),
      'me',
    )
    expect(merged).toEqual({ 0: { text: human, audio: human } })
  })

  it("withdraws the signer's own and unsigned sign-offs on unchecked active columns", () => {
    const merged = mergeQualityEntries(
      { fact_id: 'f1', updated_at: '', entries: { 0: { text: { ...human, by: 'me' }, audio: human } } },
      [{ text: 'hola', audio: 'a1' }],
      new Set(),
      new Set([0]),
      'me',
    )
    expect(merged).toEqual({})
  })

  it("keeps someone else's sign-off and non-counting human scores on unchecked columns", () => {
    const theirs = { ...human, by: 'author' }
    const low = { score: 3, model: 'human', by: 'me' }
    const merged = mergeQualityEntries(
      { fact_id: 'f1', updated_at: '', entries: { 0: { text: theirs, audio: low } } },
      [{ text: 'hola', audio: 'a1' }],
      new Set(),
      new Set([0]),
      'me',
    )
    expect(merged).toEqual({ 0: { text: theirs, audio: low } })
  })

  it('preserves inactive columns as stored', () => {
    const stored = { text: { ...human, by: 'author', fingerprint: 'fp' } }
    const merged = mergeQualityEntries(
      { fact_id: 'f1', updated_at: '', entries: { 1: stored } },
      [{ text: 'hola' }, { text: 'hello' }, { text: 'x' }],
      new Set([0]),
      new Set([0]),
    )
    expect(merged).toEqual({ 0: { text: human }, 1: stored })
  })

  it('works without a prior record', () => {
    expect(mergeQualityEntries(null, [{ text: 'a', audio: 'm' }], new Set([0]), new Set([0])))
      .toEqual({ 0: { text: human, audio: human } })
  })
})

describe('countsAsSignOff', () => {
  it('counts only human / 10', () => {
    expect(countsAsSignOff({ score: 10, model: 'human' })).toBe(true)
    expect(countsAsSignOff({ score: 9, model: 'human' })).toBe(false)
    expect(countsAsSignOff({ score: 10, model: 'claude' })).toBe(false)
    expect(countsAsSignOff(undefined)).toBe(false)
  })
})

describe('humanVerifiedIndexes', () => {
  const human = { score: 10, model: 'human' }

  it('lists active columns whose every scoreable aspect is signed off', () => {
    const quality = {
      fact_id: 'f1',
      updated_at: '',
      entries: {
        0: { text: human, audio: human },
        1: { text: human },
        2: { text: { score: 5, model: 'human' } },
        3: { text: human },
        4: { text: human },
      },
    }
    const entries = [
      { text: 'a', audio: 'm' },
      { text: 'b', audio: 'm' },
      { text: 'c' },
      { text: 'd' },
      { text: ' ' },
    ]
    expect(humanVerifiedIndexes(quality, entries, new Set([0, 1, 2, 4]))).toEqual(new Set([0]))
  })

  it('is empty without a quality record', () => {
    expect(humanVerifiedIndexes(null, [{ text: 'a' }], new Set([0]))).toEqual(new Set())
  })
})
