'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import z from 'zod'
import { formatErrorMessage, formDataToObject } from '@/utils/format'
import { dayAtOffset } from '@/utils/utc-offset'
import { parseUtcOffset } from '@/modules/cards/cards.schema'
import { crateOrUpdateDeckSchema, dropUnchangedFieldTags, updateImportedDeckSchema } from '@/modules/decks/decks.schema'
import {
  createDeckService,
  deleteDeckService,
  getAllDecksService,
  updateDeckService,
  updateImportedDeckService,
} from '@/modules/decks/decks.service'

/** 服务器上的日期不同于 `shownDay` 时重新加载卡组列表；日期未变或加载失败时返回 null */
export async function getNewDayDecksAction(utcOffset: number, shownDay?: string) {
  const offset = parseUtcOffset(String(utcOffset))
  const day = dayAtOffset(offset)
  if (day === shownDay) return null
  const res = await getAllDecksService(offset)
  return res.success ? { data: res.data.decks ?? [], utcOffset: offset, day } : null
}

/**
 * 创建卡组的action
 */
export const createDeckAction: ActionFunction = async (_, formData) => {
  const data = formDataToObject(formData)
  data['submissionId'] = crypto.randomUUID()
  const result = crateOrUpdateDeckSchema.safeParse(data)
  if (!result.success) {
    return {
      validationErrors: z.flattenError(result.error).fieldErrors,
      data,
    }
  }
  const res = await createDeckService(result.data)
  if (!res.success) {
    return {
      error: res.message,
      data,
      success: false,
    }
  }
  revalidatePath('/decks')
  redirect('/decks')
}

/**
 * 更新卡组
 */
export const updateDeckAction: ActionFunctionPayload<string> = async (deckId, _, formData) => {
  const data = formDataToObject(formData)
  data['submissionId'] = crypto.randomUUID()
  // The form is shown again with `data` on failure, so only the request drops the tags.
  const payload = { ...data }
  dropUnchangedFieldTags(payload)
  const result = crateOrUpdateDeckSchema.safeParse(payload)
  if (!result.success) {
    return {
      validationErrors: z.flattenError(result.error).fieldErrors,
      data,
    }
  }
  const res = await updateDeckService(deckId, result.data)
  if (!res.success) {
    return {
      error: res.message,
      data,
      success: false,
    }
  }
  revalidatePath('/decks')
  redirect('/decks')
}

/**
 * 更新导入卡组。名称和字段即使存在于 FormData 中也会被 schema 丢弃。
 */
export const updateImportedDeckAction: ActionFunctionPayload<string> = async (deckId, _, formData) => {
  const data = formDataToObject(formData)
  data['submissionId'] = crypto.randomUUID()
  const result = updateImportedDeckSchema.safeParse(data)
  if (!result.success) {
    return {
      validationErrors: z.flattenError(result.error).fieldErrors,
      data,
    }
  }
  const res = await updateImportedDeckService(deckId, result.data)
  if (!res.success) {
    return {
      error: res.message,
      data,
      success: false,
    }
  }
  revalidatePath('/decks')
  redirect('/decks')
}

/**
 * 删除卡组的 Action
 */
export const deleteDeckAction: ActionFunctionPayload<string> = async (deckId) => {
  try {
    const res = await deleteDeckService(deckId)
    if (!res.success) {
      return {
        error: res.message,
        success: false,
      }
    }
  } catch (error) {
    return {
      error: formatErrorMessage(error, 'deleteDeckAction failed'),
      success: false,
    }
  }
  revalidatePath('/decks')
  redirect('/decks')
}
