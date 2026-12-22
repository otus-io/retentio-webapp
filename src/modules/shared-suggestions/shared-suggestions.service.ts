import * as sharedApi from '@/api/shared-suggestions'
import { ServiceResponse } from '@/lib/response'
import type { SharedScopeDTO } from '@/modules/shared-suggestions/shared-suggestions.schema'

export async function getSharedFieldsService(deckId: string) {
  try {
    return ServiceResponse.success(await sharedApi.getSharedFields(deckId))
  } catch (e) {
    return ServiceResponse.error('getSharedFieldsService failed', e)
  }
}

export async function putSharedFieldsService(deckId: string, suggestions: boolean) {
  try {
    return ServiceResponse.success(await sharedApi.putSharedFields(deckId, suggestions))
  } catch (e) {
    return ServiceResponse.error('putSharedFieldsService failed', e)
  }
}

export async function getSharedSuggestionsService(deckId: string, cursor?: string) {
  try {
    return ServiceResponse.success(await sharedApi.getSharedSuggestions(deckId, cursor))
  } catch (e) {
    return ServiceResponse.error('getSharedSuggestionsService failed', e)
  }
}

export async function acceptSharedSuggestionsService(deckId: string, data: SharedScopeDTO) {
  try {
    return ServiceResponse.success(await sharedApi.acceptSharedSuggestions(deckId, data))
  } catch (e) {
    return ServiceResponse.error('acceptSharedSuggestionsService failed', e)
  }
}

export async function dismissSharedSuggestionsService(deckId: string, data: SharedScopeDTO) {
  try {
    return ServiceResponse.success(await sharedApi.dismissSharedSuggestions(deckId, data))
  } catch (e) {
    return ServiceResponse.error('dismissSharedSuggestionsService failed', e)
  }
}
