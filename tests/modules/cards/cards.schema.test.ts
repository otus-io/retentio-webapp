import { describe, expect, it } from 'vitest'
import {
  computeIntervalRange,
  countdownToUnit,
  intervalScaleColor,
  intervalScaleGradient,
  intervalToUnit,
  parseMediaUrl,
  parseUtcOffset,
  reviewDayToDate,
  summarizeReviewDays,
} from '@/modules/cards/cards.schema'

describe('computeIntervalRange', () => {
  it('floors an invalid window to 600 seconds', () => {
    expect(computeIntervalRange(1100, 500, 500)).toEqual({ min: 300, max: 2400, def: 1200 })
  })

  it('uses fixed factors when overdue', () => {
    expect(computeIntervalRange(5000, 0, 1000)).toEqual({ min: 500, max: 4000, def: 2000 })
  })

  it('scales factors by urgency when not yet due', () => {
    // interval 1000, urgency 0.5
    expect(computeIntervalRange(500, 0, 1000)).toEqual({ min: 750, max: 2500, def: 1500 })
  })

  it('floors short intervals to 600 seconds (unseen marker)', () => {
    expect(computeIntervalRange(1301, 1000, 1001)).toEqual({ min: 300, max: 2400, def: 1200 })
  })

  it('collapses the range to the interval at urgency 0', () => {
    expect(computeIntervalRange(0, 0, 1000)).toEqual({ min: 1000, max: 1000, def: 1000 })
  })

  it('gives an unseen card the full range before its queue slot, too', () => {
    // served 2h before its queue slot: last = due - 1 → interval floored to 600
    expect(computeIntervalRange(1000, 8199, 8200)).toEqual({ min: 300, max: 2400, def: 1200 })
  })
})

describe('countdownToUnit', () => {
  it.each([
    [59, 59, 'second'],
    [61, 2, 'minute'],
    [3540, 59, 'minute'],
    [3541, 1, 'hour'],
    [5 * 3600 + 60, 5, 'hour'],
    [23.6 * 3600, 1, 'day'],
    [3 * 86400, 3, 'day'],
  ])('%s seconds is %s %s', (seconds, value, unit) => {
    expect(countdownToUnit(seconds)).toEqual({ value, unit })
  })
})

describe('interval scale colours', () => {
  const range = { min: 500, max: 4000, def: 2000 }
  const HARD = 'oklch(0.660 0.180 28.0)'
  const EASY = 'oklch(0.720 0.130 160.0)'
  const MIDDLE = 'oklch(0.690 0.155 94.0)'

  it('sweeps from red at min to green at max, clamping outside the range', () => {
    expect(intervalScaleColor(500, range)).toBe(HARD)
    expect(intervalScaleColor(2250, range)).toBe(MIDDLE)
    expect(intervalScaleColor(4000, range)).toBe(EASY)
    expect(intervalScaleColor(0, range)).toBe(HARD)
    expect(intervalScaleColor(9999, range)).toBe(EASY)
  })

  it('uses the middle colour for a collapsed range', () => {
    expect(intervalScaleColor(300, { min: 300, max: 300, def: 300 })).toBe(MIDDLE)
  })

  it('samples the sweep into an evenly spaced gradient', () => {
    const gradient = intervalScaleGradient(range)
    expect(gradient.startsWith(`linear-gradient(to right, ${HARD} 0%, `)).toBe(true)
    expect(gradient.endsWith(`${EASY} 100%)`)).toBe(true)
    expect(gradient).toContain(`${MIDDLE} 50%`)
    expect(gradient.match(/oklch\(/g)).toHaveLength(21)
  })
})

describe('intervalToUnit', () => {
  it.each([
    [30, { value: 30, unit: 'second' }],
    [90, { value: 1.5, unit: 'minute' }],
    [7200, { value: 2, unit: 'hour' }],
    [86400 * 3, { value: 3, unit: 'day' }],
    [86400 * 45, { value: 1.5, unit: 'month' }],
    [86400 * 365 * 2, { value: 2, unit: 'year' }],
  ])('%i seconds', (seconds, expected) => {
    expect(intervalToUnit(seconds)).toEqual(expected)
  })
})

describe('parseMediaUrl', () => {
  it('extracts the id and snapshot version', () => {
    expect(parseMediaUrl('https://api.x/api/media/abc?v=3')).toEqual({ id: 'abc', version: 3 })
  })

  it('omits a missing or invalid version', () => {
    expect(parseMediaUrl('https://api.x/api/media/abc')).toEqual({ id: 'abc' })
    expect(parseMediaUrl('https://api.x/api/media/abc?v=x')).toEqual({ id: 'abc' })
  })

  it('treats a bare value as the id', () => {
    expect(parseMediaUrl('raw-id')).toEqual({ id: 'raw-id' })
  })
})

describe('summarizeReviewDays', () => {
  it('merges series by day and computes totals', () => {
    const summary = summarizeReviewDays([
      [{ day: '20260906', count: 2 }, { day: '20260907', count: 0 }],
      [{ day: '20260906', count: 1 }, { day: '20260907', count: 4 }],
    ])
    expect(summary.days).toEqual([{ day: '20260906', count: 3 }, { day: '20260907', count: 4 }])
    expect(summary.total).toBe(7)
    expect(summary.today).toBe(4)
    expect(summary.activeDays).toBe(2)
    expect(summary.average).toBe(3.5)
    // 2026-09-06 is a Sunday
    expect(summary.weekdays).toEqual([3, 4, 0, 0, 0, 0, 0])
  })

  it('keeps only the latest days when series straddle UTC midnight', () => {
    const summary = summarizeReviewDays([
      [{ day: '20260906', count: 2 }, { day: '20260907', count: 1 }],
      [{ day: '20260907', count: 3 }, { day: '20260908', count: 5 }],
    ], 2)
    expect(summary.days).toEqual([{ day: '20260907', count: 4 }, { day: '20260908', count: 5 }])
    expect(summary.total).toBe(9)
    expect(summary.today).toBe(5)
    expect(summary.average).toBe(4.5)
  })

  it('handles no data', () => {
    expect(summarizeReviewDays([])).toEqual({
      days: [],
      total: 0,
      today: 0,
      activeDays: 0,
      average: 0,
      weekdays: [0, 0, 0, 0, 0, 0, 0],
    })
  })
})

describe('reviewDayToDate', () => {
  it('parses YYYYMMDD as UTC midnight', () => {
    expect(reviewDayToDate('20260102').toISOString()).toBe('2026-01-02T00:00:00.000Z')
  })
})

describe('parseUtcOffset', () => {
  it.each([['480', 480], ['-300', -300], ['-720', -720], ['840', 840]])('accepts %s', (value, expected) => {
    expect(parseUtcOffset(value)).toBe(expected)
  })

  it.each([[undefined], [''], ['abc'], ['1.5'], ['-721'], ['841'], [['480', '0']]])('falls back to 0 for %s', (value) => {
    expect(parseUtcOffset(value)).toBe(0)
  })
})
