import { request } from '@/utils/request'
import type { TagsListResponseDTO } from '@/modules/tags/tags.schema'
import type { PostponePreviewResponseDTO, PostponeReviewsDTO, PostponeReviewsResponseDTO } from '@/modules/cards/postpone'
import type {
  CardStatsResponseDTO,
  DeleteCardResponseDTO,
  HideCardResponseDTO,
  NextCardResponseDTO,
  ReviewCardDTO,
  ReviewCardResponseDTO,
  ReviewsByDayResponseDTO,
  StudyMode,
} from '@/modules/cards/cards.schema'

/**
 * 按学习模式获取下一张卡片（可按标签过滤）
 */
export function getNextCard(deckId: string, mode: StudyMode, tagId?: string) {
  const search = new URLSearchParams({ mode })
  if (tagId) search.set('tag_id', tagId)
  return request<NextCardResponseDTO>(`/api/decks/${deckId}/card?${search}`)
}

/** The first card waits at most this long for the postpone preview. */
const POSTPONE_PREVIEW_TIMEOUT_MS = 10_000

/**
 * 预览推迟复习后的到期卡片数
 */
export function getPostponePreview(deckId: string) {
  return request<PostponePreviewResponseDTO>(`/api/decks/${deckId}/postpone`, {
    signal: AbortSignal.timeout(POSTPONE_PREVIEW_TIMEOUT_MS),
  })
}

/**
 * 推迟整个卡组的复习
 */
export function postponeReviews(deckId: string, data: PostponeReviewsDTO) {
  return request<PostponeReviewsResponseDTO>(`/api/decks/${deckId}/postpone`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

/**
 * 提交复习结果（新的间隔秒数）
 */
export function reviewCard(deckId: string, data: ReviewCardDTO) {
  return request<ReviewCardResponseDTO>(`/api/decks/${deckId}/card`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

/**
 * 隐藏 / 取消隐藏卡片
 */
export function hideCard(deckId: string, cardId: string, hidden = true) {
  return request<HideCardResponseDTO>(`/api/decks/${deckId}/card`, {
    method: 'PATCH',
    body: JSON.stringify({ card_id: cardId, hidden }),
  })
}

/**
 * 删除单张卡片（词条保留）
 */
export function deleteCard(deckId: string, cardId: string) {
  return request<DeleteCardResponseDTO>(`/api/decks/${deckId}/cards/${cardId}`, {
    method: 'DELETE',
  })
}

/**
 * 卡片统计
 */
export function getCardStats(deckId: string, tagId?: string) {
  const search = new URLSearchParams({ stats_only: 'true' })
  if (tagId) search.set('tag_id', tagId)
  return request<CardStatsResponseDTO>(`/api/decks/${deckId}/cards?${search}`)
}

/**
 * 按天统计复习次数；`utcOffset` 为客户端时区（相对 UTC 向东的分钟数）
 */
export function getReviewsByDay(deckId: string, days: number, utcOffset: number) {
  return request<ReviewsByDayResponseDTO>(`/api/decks/${deckId}/reviews/by-day?days=${days}&utc_offset=${utcOffset}`)
}

/**
 * 本卡组词条上实际使用的标签（学习时按 tag_id 过滤）
 */
export function getStudyTags(deckId: string) {
  return request<TagsListResponseDTO>(
    `/api/tags?${new URLSearchParams({ used_on: 'fact', deck_id: deckId, unused: 'exclude' })}`,
  )
}
