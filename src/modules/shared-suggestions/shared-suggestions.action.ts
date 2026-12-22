'use server'

import { revalidatePath } from 'next/cache'
import type {
  SharedAcceptResult,
  SharedPreview,
  SharedScopeDTO,
} from '@/modules/shared-suggestions/shared-suggestions.schema'
import {
  acceptSharedSuggestionsService,
  dismissSharedSuggestionsService,
  getSharedFieldsService,
  getSharedSuggestionsService,
  putSharedFieldsService,
} from '@/modules/shared-suggestions/shared-suggestions.service'

/** 读取共享建议开关 */
export async function getSharedFieldsAction(deckId: string): Promise<ActionState<boolean>> {
  const res = await getSharedFieldsService(deckId)
  return res.success ? { success: true, data: res.data.suggestions } : { success: false, error: res.message }
}

/** 开启或关闭共享建议 */
export async function setSharedSuggestionsAction(deckId: string, on: boolean): Promise<ActionState<boolean>> {
  const res = await putSharedFieldsService(deckId, on)
  return res.success ? { success: true, data: res.data.suggestions } : { success: false, error: res.message }
}

/** 一页共享建议 */
export async function getSharedSuggestionsAction(deckId: string, cursor?: string): Promise<ActionState<SharedPreview>> {
  const res = await getSharedSuggestionsService(deckId, cursor)
  return res.success ? { success: true, data: res.data } : { success: false, error: res.message }
}

/** 接受建议；接受后卡组内容变化，刷新列表页 */
export async function acceptSharedSuggestionsAction(
  deckId: string,
  scope: SharedScopeDTO,
): Promise<ActionState<SharedAcceptResult>> {
  const res = await acceptSharedSuggestionsService(deckId, scope)
  if (!res.success) return { success: false, error: res.message }
  revalidatePath('/decks')
  return { success: true, data: res.data }
}

/** 忽略建议，返回被忽略的数量 */
export async function dismissSharedSuggestionsAction(
  deckId: string,
  scope: SharedScopeDTO,
): Promise<ActionState<number>> {
  const res = await dismissSharedSuggestionsService(deckId, scope)
  return res.success ? { success: true, data: res.data.dismissed } : { success: false, error: res.message }
}
