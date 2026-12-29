/** The deck after skipping some steps. Hidden cards are not counted. */
export interface PostponeOption {
  due_reviews: number
  due_new: number
  oldest_due_days: number | null
}

/** What skipping time does to the deck; `options[s]` is the result of skipping `s` steps. */
export interface PostponePreview {
  /** Unix seconds; null when the deck was never reviewed */
  latest_review: number | null
  /** Earliest due date of the visible unseen cards (Unix seconds), null without one */
  queue_start: number | null
  step_hours: number
  /** Steps that skip the whole break */
  break_steps: number
  max_steps: number
  options: PostponeOption[]
}

export type PostponePreviewResponseDTO = BaseApiResult<PostponePreview>

export interface PostponeReviewsDTO {
  steps: number
  latest_review?: number
  queue_start?: number
}

export type PostponeReviewsResponseDTO = BaseApiResult<{ steps: number, now: number }>

const DAY_SEC = 86400
/** Full days without a review that make a break long enough to prompt for. */
const POSTPONE_AWAY_DAYS = 3

/** True when `latestReview` is long enough ago for the postpone prompt (both in Unix seconds). */
export function isPostponeBreak(latestReview: number | null, nowSec: number): boolean {
  return latestReview !== null && nowSec - latestReview >= POSTPONE_AWAY_DAYS * DAY_SEC
}

export const postponeDue = (option: PostponeOption) => option.due_reviews + option.due_new

/**
 * The steps worth offering, from the fewest due cards to all of them. Many steps can leave the same number due; of
 * those only the one closest to the whole break is kept, and leaving every card due skips nothing.
 */
export function postponeStops({ options, break_steps }: PostponePreview): number[] {
  const stepsByDue = new Map<number, number>()
  options.forEach((option, steps) => {
    const kept = stepsByDue.get(postponeDue(option))
    if (kept === undefined || Math.abs(steps - break_steps) < Math.abs(kept - break_steps)) {
      stepsByDue.set(postponeDue(option), steps)
    }
  })
  stepsByDue.set(postponeDue(options[0]), 0)
  return [...stepsByDue.values()].sort((a, b) => b - a)
}

/** Null when the payload leaves nothing to choose. */
export function parsePostponePreview(preview: PostponePreview): PostponePreview | null {
  const { options, break_steps } = preview
  return options.length > 1 && break_steps < options.length && postponeStops(preview).length > 1 ? preview : null
}

/** Full days of a break, null without one long enough to mention. */
export function postponeDaysAway({ break_steps, step_hours }: PostponePreview): number | null {
  const days = Math.floor(break_steps * step_hours / 24)
  return days >= POSTPONE_AWAY_DAYS ? days : null
}

/** Position in `stops` that removes the whole break, or the fewest cards without one. Always moves a card. */
export function postponeStart(preview: PostponePreview, stops: number[]): number {
  if (postponeDaysAway(preview) === null) return 0
  const { options, break_steps } = preview
  const due = postponeDue(options[break_steps])
  return Math.min(stops.findIndex((steps) => postponeDue(options[steps]) === due), stops.length - 2)
}

/** The queue moves by whole steps, never past the time of the skip. */
function queueStartAfter(start: number | null, steps: number, nowSec: number, stepSec: number): number | null {
  if (start === null || start > nowSec) return start
  return start + Math.min(steps, Math.floor((nowSec - start) / stepSec)) * stepSec
}

/**
 * Whether `after` is the deck of `before` with `steps` skipped, e.g. when the response was lost. Seen or unseen cards
 * may have stayed where they were. After more than the break, the latest review is the time of the skip. An actual
 * review looks the same, but leaves an overdue queue in place, or without one about as many cards due as before.
 */
export function isPostponeApplied(before: PostponePreview, steps: number, after: PostponePreview): boolean {
  const stepSec = before.step_hours * 3600
  const start = before.queue_start
  if (start !== null && after.queue_start === start + steps * stepSec) return true
  if (after.latest_review === null || before.latest_review === null) return false
  if (after.latest_review === before.latest_review + steps * stepSec) return true
  if (
    steps <= before.break_steps
    || after.latest_review <= before.latest_review + before.break_steps * stepSec
  ) return false
  const expectedStart = queueStartAfter(start, steps, after.latest_review, stepSec)
  if (expectedStart !== start) return after.queue_start === expectedStart
  const due = postponeDue(after.options[0])
  return due - postponeDue(before.options[steps]) < postponeDue(before.options[0]) - due
}
