import { request } from '@/utils/request'
import {
  sharedItemId,
  type SharedAcceptResponseDTO,
  type SharedDismissResponseDTO,
  type SharedFieldsResponseDTO,
  type SharedPreviewResponseDTO,
  type SharedScopeDTO,
} from '@/modules/shared-suggestions/shared-suggestions.schema'

const base = (deckId: string) => `/api/decks/${deckId}/contributions/${sharedItemId(deckId)}/shared-suggestions`

/** 读取卡组是否开启共享建议 */
export function getSharedFields(deckId: string) {
  return request<SharedFieldsResponseDTO>(`/api/decks/${deckId}/shared-fields`)
}

/** 开启或关闭共享建议 */
export function putSharedFields(deckId: string, suggestions: boolean) {
  return request<SharedFieldsResponseDTO>(`/api/decks/${deckId}/shared-fields`, {
    method: 'PUT',
    body: JSON.stringify({ suggestions }),
  })
}

/** 一页待处理的共享建议 */
export function getSharedSuggestions(deckId: string, cursor?: string, limit?: number) {
  const qs = new URLSearchParams()
  if (cursor) qs.set('cursor', cursor)
  if (limit) qs.set('limit', String(limit))
  return request<SharedPreviewResponseDTO>(`${base(deckId)}${qs.size ? `?${qs}` : ''}`)
}

/** 接受一条、一张卡或全部建议 */
export function acceptSharedSuggestions(deckId: string, data: SharedScopeDTO) {
  return request<SharedAcceptResponseDTO>(`${base(deckId)}/accept`, { method: 'POST', body: JSON.stringify(data) })
}

/** 忽略一条、一张卡或全部建议 */
export function dismissSharedSuggestions(deckId: string, data: SharedScopeDTO) {
  return request<SharedDismissResponseDTO>(`${base(deckId)}/dismiss`, { method: 'POST', body: JSON.stringify(data) })
}
