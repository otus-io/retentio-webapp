import { request } from '@/utils/request'
import type {
  CreateOrUpdateDeckDTO,
  CreateOrUpdateDeckResponseDTO,
  DeckResponseDTO,
  DecksListResponseDTO,
  DeleteDeckResponseDTO,
  UpdateImportedDeckDTO,
} from '@/modules/decks/decks.schema'

/**
 * 获取所有卡组；`utcOffset`（相对 UTC 向东的分钟数）决定 `total_reviews_today` 的“今天”
 */
export function getAllDecks(utcOffset = 0) {
  return request<DecksListResponseDTO>(`/api/decks${utcOffset ? `?utc_offset=${utcOffset}` : ''}`)
}

/**
 * 获取单个卡组
 */
export function getDeck(deckId: string) {
  return request<DeckResponseDTO>(`/api/decks/${deckId}`)
}

/**
 * 创建卡组
 */
export function createDeck(data: CreateOrUpdateDeckDTO) {
  return request<CreateOrUpdateDeckResponseDTO>('/api/decks', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

/**
 * 更新卡组
 */
export function updateDeck(deckId: string, data: CreateOrUpdateDeckDTO) {
  return request<CreateOrUpdateDeckResponseDTO>(`/api/decks/${deckId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

/**
 * 导入卡组的名称和字段来自源快照，PATCH 时只能发送 rate。
 */
export function updateImportedDeck(deckId: string, data: UpdateImportedDeckDTO) {
  return request<CreateOrUpdateDeckResponseDTO>(`/api/decks/${deckId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

/**
 * 删除卡组
 */
export function deleteDeck(deckId: string) {
  return request<DeleteDeckResponseDTO>(`/api/decks/${deckId}`, {
    method: 'DELETE',
  })
}
