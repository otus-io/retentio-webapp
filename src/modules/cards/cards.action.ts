'use server'

import type { CardStats, NextCardMeta, NextCardResponseDTO, StudyMode } from '@/modules/cards/cards.schema'
import {
  deleteCardService,
  getCardStatsService,
  getNextCardService,
  getPostponePreviewService,
  getStudyTagsService,
  hideCardService,
  postponeReviewsService,
  reviewCardService,
} from '@/modules/cards/cards.service'
import type { PostponePreview, PostponeReviewsDTO } from '@/modules/cards/postpone'
import type { Tag } from '@/modules/tags/tags.schema'

interface CardPayload {
  deckId: string
  cardId: string
}

export interface NextCardResult {
  card: NextCardResponseDTO['data'] | null
  stats: CardStats | null
  meta: NextCardMeta
}

/** 获取下一张卡片与（同一过滤条件下的）统计 */
export async function getNextCardAction(
  deckId: string,
  mode: StudyMode,
  tagId?: string,
): Promise<ActionState<NextCardResult>> {
  const [card, stats] = await Promise.all([
    getNextCardService(deckId, mode, tagId),
    getCardStatsService(deckId, tagId),
  ])
  if (!card.success) return { success: false, error: card.message }
  // With nothing to serve, the API sends `card: []` rather than leaving it out.
  const served = Array.isArray(card.data.card) ? { ...card.data, card: undefined } : card.data
  return { success: true, data: { card: served, stats: stats.success ? stats.data.stats : null, meta: card.meta } }
}

/** Tags to filter a study session by. The filter is optional, so a failed request gives none. */
export async function getStudyTagsAction(deckId: string): Promise<Tag[]> {
  const res = await getStudyTagsService(deckId)
  const tags = res.success ? [...res.data.tags ?? []] : []
  // Natural order, so "Chapter 2" comes before "Chapter 10".
  return tags.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
}

/** 推迟复习的预览；请求失败时返回 null（只是不显示提示） */
export async function getPostponePreviewAction(deckId: string): Promise<PostponePreview | null> {
  const res = await getPostponePreviewService(deckId)
  return res.success ? res.data : null
}

/** `conflict`: the preview no longer fits the deck. `failed`: the server may still have applied the request. */
export type PostponeOutcome = 'applied' | 'conflict' | 'failed'

/** 推迟复习 */
export async function postponeReviewsAction(deckId: string, data: PostponeReviewsDTO): Promise<PostponeOutcome> {
  const res = await postponeReviewsService(deckId, data)
  if (res.success) return 'applied'
  return res.status === 400 || res.status === 409 ? 'conflict' : 'failed'
}

/** 提交复习 */
export async function reviewCardAction({ deckId, cardId, interval }: CardPayload & { interval: number }): Promise<ActionState> {
  const res = await reviewCardService(deckId, cardId, interval)
  if (!res.success) return { success: false, error: res.message }
  return { success: true }
}

/** 隐藏卡片 */
export async function hideCardAction({ deckId, cardId }: CardPayload): Promise<ActionState> {
  const res = await hideCardService(deckId, cardId)
  if (!res.success) return { success: false, error: res.message }
  return { success: true }
}

/** 删除卡片 */
export async function deleteCardAction({ deckId, cardId }: CardPayload): Promise<ActionState> {
  const res = await deleteCardService(deckId, cardId)
  if (!res.success) return { success: false, error: res.message }
  return { success: true }
}
