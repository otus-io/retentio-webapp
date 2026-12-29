/**
 * 卡片某一面的条目（媒体字段为完整下载 URL）
 */
export interface CardEntry {
  field?: string
  text?: string
  audio?: string
  image?: string
  video?: string
}

export interface StudyCard {
  id: string
  fact_id: string
  template: number[][]
  /** Unix 秒 */
  last_review: number
  /** Unix 秒 */
  due_date: number
  hidden: boolean
  created_at: number
  front: CardEntry[]
  back: CardEntry[]
}

/**
 * Which cards to study: due ones, seen ones ahead of schedule, every seen one again, or unseen ones early.
 */
export type StudyMode = 'due' | 'ahead' | 'again' | 'unseen'

/** What can be studied next when no card is due; everything but `deck_*` is within the tag filter. */
export interface StudyMore {
  unseen: number
  ahead: number
  seen: number
  deck_due: number
  deck_unseen: number
  /** Seconds from the response until the next card is due */
  next_due_in: number
}

export interface NextCardMeta {
  /** Unix seconds; missing for a deck never reviewed */
  latest_review?: number
  postpone_suggested?: boolean
  /** Only with `mode=due` and nothing due; missing when there is nothing to study at all */
  more?: StudyMore
}

export type NextCardResponseDTO = BaseApiResult<{
  card?: StudyCard
  urgency?: number
  next_card?: StudyCard & { urgency: number }
}, NextCardMeta>

export interface ReviewCardDTO {
  card_id: string
  interval: number
  last_review: number
}

export type ReviewCardResponseDTO = BaseApiResult<{
  last_review: number
  due_date: number
  new_interval: number
}>

export type HideCardResponseDTO = BaseApiResult<{ hidden_status: boolean }>

export type DeleteCardResponseDTO = BaseApiResult<{ card_id: string }>

export interface CardStats {
  cards_count: number
  facts_count: number
  unseen_cards: number
  reviewed_cards: number
  due_cards: number
  hidden_cards: number
  new_cards_today: number
  last_reviewed_at: number
}

export type CardStatsResponseDTO = BaseApiResult<{ stats: CardStats }>

export interface ReviewDay {
  /** 响应 `timezone` 时区下的 `YYYYMMDD` */
  day: string
  count: number
}

export type ReviewsByDayResponseDTO = BaseApiResult<{ days: ReviewDay[], timezone: string }>

export interface IntervalRange {
  min: number
  max: number
  def: number
}

const MIN_INTERVAL_SEC = 300
const MIN_FACTOR = 0.5
const MAX_FACTOR = 4
const DEF_FACTOR = 2

/**
 * 计算复习间隔的允许范围（秒），规则见 docs/api.md「Review a Card」。
 * 小于 300 秒（含异常的 due_date <= last_review）一律按 300 秒计算。
 */
export function computeIntervalRange(nowSec: number, lastReview: number, dueDate: number): IntervalRange {
  const interval = Math.max(MIN_INTERVAL_SEC, dueDate - lastReview)
  // 未学卡片（due - last == 1）的 last_review 只是队列占位值，首次复习不存在"提前"，始终使用完整刻度。
  const isUnseen = dueDate - lastReview === 1
  const urgency = isUnseen ? 1 : Math.max(0, nowSec - lastReview) / interval
  const scale = (factor: number) => urgency >= 1
    ? interval * factor
    : interval * ((factor - 1) * urgency + 1)
  const min = Math.round(scale(MIN_FACTOR))
  const max = Math.max(Math.round(scale(MAX_FACTOR)), min)
  const def = Math.min(Math.max(Math.round(scale(DEF_FACTOR)), min), max)
  return { min, max, def }
}

type Oklch = [lightness: number, chroma: number, hue: number]

// 难（红）→ 易（绿）一次连续扫过色相，经过琥珀、黄绿；在 OKLCH 中插值，过渡在视觉上均匀平滑。
const HARD_OKLCH: Oklch = [0.66, 0.18, 28]
const EASY_OKLCH: Oklch = [0.72, 0.13, 160]
const GRADIENT_STOPS = 20

const oklch = ([l, c, h]: Oklch) => `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})`
const mixOklch = (a: Oklch, b: Oklch, t: number): Oklch => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Oklch

/** 间隔刻度上某个值的颜色：从 min（红）到 max（绿）按位置线性过渡；范围收缩时取中间色。 */
export function intervalScaleColor(seconds: number, range: IntervalRange): string {
  const { min, max } = range
  if (max <= min) return oklch(mixOklch(HARD_OKLCH, EASY_OKLCH, 0.5))
  const t = (Math.min(Math.max(seconds, min), max) - min) / (max - min)
  return oklch(mixOklch(HARD_OKLCH, EASY_OKLCH, t))
}

/** 刻度轨道的 CSS 渐变，从 intervalScaleColor 均匀取样。 */
export function intervalScaleGradient(range: IntervalRange): string {
  const stops = Array.from({ length: GRADIENT_STOPS + 1 }, (_, i) => {
    const t = i / GRADIENT_STOPS
    return `${intervalScaleColor(range.min + (range.max - range.min) * t, range)} ${t * 100}%`
  })
  return `linear-gradient(to right, ${stops.join(', ')})`
}

export type IntervalUnit = 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year'

const UNITS: [IntervalUnit, number][] = [
  ['year', 365 * 86400],
  ['month', 30 * 86400],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
]

/**
 * 把秒数换成最大的合适单位（保留一位小数），用于 Intl 单位格式化。
 */
export function intervalToUnit(seconds: number): { value: number, unit: IntervalUnit } {
  for (const [unit, size] of UNITS) {
    if (seconds >= size) return { value: Math.round((seconds / size) * 10) / 10, unit }
  }
  return { value: Math.round(seconds), unit: 'second' }
}

/** Time left in the largest fitting unit: minutes round up, hours and days to the nearest, as in the mobile app. */
export function countdownToUnit(seconds: number): { value: number, unit: IntervalUnit } {
  if (seconds < 60) return { value: seconds, unit: 'second' }
  const minutes = Math.ceil(seconds / 60)
  if (minutes < 60) return { value: minutes, unit: 'minute' }
  const hours = Math.round(seconds / 3600)
  if (hours < 24) return { value: hours, unit: 'hour' }
  return { value: Math.round(seconds / 86400), unit: 'day' }
}

/**
 * 解析卡片媒体 URL（`…/api/media/{id}?v=3`）得到媒体 ID 与快照版本。
 */
export function parseMediaUrl(url: string): { id: string, version?: number } {
  const match = /\/api\/media\/([^/?#]+)(?:\?(.*))?/.exec(url)
  if (!match) return { id: url }
  const v = Number(new URLSearchParams(match[2] ?? '').get('v'))
  return v > 0 ? { id: match[1], version: v } : { id: match[1] }
}

export const REVIEW_RANGES = [7, 30, 90, 365] as const

/** 解析 `utc_offset` 查询参数（分钟）；无效时返回 0，超出范围后端会返回 400 */
export function parseUtcOffset(value: unknown): number {
  const offset = typeof value === 'string' ? Number(value) : 0
  return Number.isInteger(offset) && offset >= -720 && offset <= 840 ? offset : 0
}

export interface ReviewSummary {
  days: ReviewDay[]
  total: number
  today: number
  activeDays: number
  average: number
  /** 按星期（0 = 周日）汇总 */
  weekdays: number[]
}

/**
 * 合并多个卡组的按天序列（按 day 求和）并计算汇总指标。
 * 传入 `limit` 时只保留最近 `limit` 天（并发请求跨越零点时并集会多出一天）。
 */
export function summarizeReviewDays(series: ReviewDay[][], limit?: number): ReviewSummary {
  const byDay = new Map<string, number>()
  for (const list of series) {
    for (const { day, count } of list) byDay.set(day, (byDay.get(day) ?? 0) + count)
  }
  const days = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, count]) => ({ day, count }))
    .slice(limit ? -limit : 0)
  const weekdays = [0, 0, 0, 0, 0, 0, 0]
  let total = 0
  let activeDays = 0
  for (const { day, count } of days) {
    total += count
    if (count > 0) activeDays += 1
    weekdays[reviewDayToDate(day).getUTCDay()] += count
  }
  return {
    days,
    total,
    today: days.at(-1)?.count ?? 0,
    activeDays,
    average: days.length ? Math.round((total / days.length) * 10) / 10 : 0,
    weekdays,
  }
}

/** `YYYYMMDD` → UTC 零点 Date */
export function reviewDayToDate(day: string): Date {
  return new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(4, 6)) - 1, Number(day.slice(6, 8))))
}
