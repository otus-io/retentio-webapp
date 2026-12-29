import { describe, expect, it } from 'vitest'
import {
  isPostponeApplied,
  isPostponeBreak,
  parsePostponePreview,
  postponeDaysAway,
  type PostponePreview,
  postponeStart,
  postponeStops,
} from '@/modules/cards/postpone'

const STEP = 12 * 3600
const T = 1_700_000_000

/** A preview whose option `s` leaves `dues[s]` cards due. */
function preview(dues: number[], rest: Partial<PostponePreview> = {}): PostponePreview {
  return {
    latest_review: T,
    queue_start: null,
    step_hours: 12,
    break_steps: 0,
    max_steps: dues.length - 1,
    options: dues.map((due) => ({ due_reviews: due, due_new: 0, oldest_due_days: null })),
    ...rest,
  }
}

describe('postpone', () => {
  it('counts a break from three full days', () => {
    expect(isPostponeBreak(null, T)).toBe(false)
    expect(isPostponeBreak(T, T + 3 * 86400 - 1)).toBe(false)
    expect(isPostponeBreak(T, T + 3 * 86400)).toBe(true)
    expect(postponeDaysAway(preview([1], { break_steps: 5 }))).toBeNull()
    expect(postponeDaysAway(preview([1], { break_steps: 7 }))).toBe(3)
  })

  it('offers each number of due cards once, nearest to the whole break', () => {
    expect(postponeStops(preview([9, 9, 5, 5, 5, 2], { break_steps: 3 }))).toEqual([5, 3, 0])
  })

  it('drops a preview without a choice', () => {
    expect(parsePostponePreview(preview([9]))).toBeNull()
    expect(parsePostponePreview(preview([9, 9]))).toBeNull()
    expect(parsePostponePreview(preview([9, 3], { break_steps: 2 }))).toBeNull()
    expect(parsePostponePreview(preview([9, 3]))).not.toBeNull()
  })

  it('starts at the whole break, at the fewest cards without one, and always moves a card', () => {
    const start = (p: PostponePreview) => postponeStart(p, postponeStops(p))
    expect(start(preview([9, 8, 7]))).toBe(0)
    expect(start(preview([9, 8, 7, 6, 5, 4, 3, 2], { break_steps: 6 }))).toBe(1)
    expect(start(preview([9, 9, 9, 9, 9, 9, 9, 2], { break_steps: 6 }))).toBe(0)
  })

  it.each<[string, PostponePreview, number, PostponePreview, boolean]>([
    ['the queue moved', preview([9, 3], { queue_start: T }), 1, preview([3], { queue_start: T + STEP }), true],
    ['never reviewed, queue in place',
      preview([9, 3], { latest_review: null, queue_start: T }),
      1,
      preview([9], { latest_review: null, queue_start: T }),
      false],
    ['the latest review moved', preview([9, 3], { break_steps: 1 }), 1, preview([3], { latest_review: T + STEP }), true],
    ['nothing moved', preview([9, 3], { break_steps: 1 }), 1, preview([9]), false],
    ['reviewed since, within the break',
      preview([9, 6, 3], { break_steps: 2 }),
      1,
      preview([8], { latest_review: T + 5 * STEP }),
      false],
    ['beyond the break, the queue moved as far as it could',
      preview([9, 6, 3], { queue_start: T }),
      2,
      preview([3], { latest_review: T + STEP + 9, queue_start: T + STEP }),
      true],
    ['beyond the break, the queue stayed: a review',
      preview([9, 6, 3], { queue_start: T }),
      2,
      preview([8], { latest_review: T + STEP + 9, queue_start: T }),
      false],
    ['beyond the break without a queue, the pile dropped',
      preview([9, 6, 3]),
      2,
      preview([3], { latest_review: T + 9 }),
      true],
    ['beyond the break without a queue, one review',
      preview([9, 6, 3]),
      2,
      preview([8], { latest_review: T + 9 }),
      false],
    ['a queue in the future cannot move',
      preview([9, 3], { queue_start: T + 99 }),
      1,
      preview([3], { latest_review: T + 9, queue_start: T + 99 }),
      true],
  ])('recognises an applied postpone: %s', (_, before, steps, after, expected) => {
    expect(isPostponeApplied(before, steps, after)).toBe(expected)
  })
})
