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

/** Null without a break long enough to prompt for, or when the payload leaves nothing to choose. */
export function parsePostponePreview(preview: PostponePreview): PostponePreview | null {
  const { options, break_steps } = preview
  if (postponeDaysAway(preview) < POSTPONE_AWAY_DAYS || break_steps >= options.length) return null
  return postponeStops(preview).length > 1 ? preview : null
}

/** Full days of the break. */
export function postponeDaysAway({ break_steps, step_hours }: PostponePreview): number {
  return Math.floor(break_steps * step_hours / 24)
}

/** Position in `stops` that removes the whole break. Always moves a card. */
export function postponeStart({ options, break_steps }: PostponePreview, stops: number[]): number {
  const due = postponeDue(options[break_steps])
  return Math.min(stops.findIndex((steps) => postponeDue(options[steps]) === due), stops.length - 2)
}

/**
 * Whether `after` is the deck of `before` with `steps` skipped, e.g. when the response was lost. That moves the latest
 * review by as much. After a newer review only the queue tells. The queue alone is not enough: it also moves when new
 * cards pile up.
 */
export function isPostponeApplied(before: PostponePreview, steps: number, after: PostponePreview): boolean {
  const moved = steps * before.step_hours * 3600
  if (before.latest_review === null || after.latest_review === null) return false
  const latest = before.latest_review + moved
  return after.latest_review === latest
    || (after.latest_review > latest && before.queue_start !== null && after.queue_start === before.queue_start + moved)
}
