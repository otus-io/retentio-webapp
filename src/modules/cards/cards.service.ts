import * as cardsApi from '@/api/cards'
import { ServiceResponse } from '@/lib/response'
import type { StudyMode } from '@/modules/cards/cards.schema'
import type { PostponeReviewsDTO } from '@/modules/cards/postpone'

export async function getNextCardService(deckId: string, mode: StudyMode, tagId?: string) {
  try {
    return ServiceResponse.success(await cardsApi.getNextCard(deckId, mode, tagId))
  } catch (e) {
    return ServiceResponse.error('getNextCardService failed', e)
  }
}

export async function getPostponePreviewService(deckId: string) {
  try {
    return ServiceResponse.success(await cardsApi.getPostponePreview(deckId))
  } catch (e) {
    return ServiceResponse.error('getPostponePreviewService failed', e)
  }
}

export async function postponeReviewsService(deckId: string, data: PostponeReviewsDTO) {
  try {
    return ServiceResponse.success(await cardsApi.postponeReviews(deckId, data))
  } catch (e) {
    return ServiceResponse.error('postponeReviewsService failed', e)
  }
}

export async function reviewCardService(deckId: string, cardId: string, interval: number) {
  try {
    return ServiceResponse.success(await cardsApi.reviewCard(deckId, {
      card_id: cardId,
      interval: Math.round(interval),
      last_review: Math.floor(Date.now() / 1000),
    }))
  } catch (e) {
    return ServiceResponse.error('reviewCardService failed', e)
  }
}

export async function hideCardService(deckId: string, cardId: string) {
  try {
    return ServiceResponse.success(await cardsApi.hideCard(deckId, cardId))
  } catch (e) {
    return ServiceResponse.error('hideCardService failed', e)
  }
}

export async function deleteCardService(deckId: string, cardId: string) {
  try {
    return ServiceResponse.success(await cardsApi.deleteCard(deckId, cardId))
  } catch (e) {
    return ServiceResponse.error('deleteCardService failed', e)
  }
}

export async function getCardStatsService(deckId: string, tagId?: string) {
  try {
    return ServiceResponse.success(await cardsApi.getCardStats(deckId, tagId))
  } catch (e) {
    return ServiceResponse.error('getCardStatsService failed', e)
  }
}

export async function getReviewsByDayService(deckId: string, days: number, utcOffset: number) {
  try {
    return ServiceResponse.success(await cardsApi.getReviewsByDay(deckId, days, utcOffset))
  } catch (e) {
    return ServiceResponse.error('getReviewsByDayService failed', e)
  }
}

export async function getStudyTagsService(deckId: string) {
  try {
    return ServiceResponse.success(await cardsApi.getStudyTags(deckId))
  } catch (e) {
    return ServiceResponse.error('getStudyTagsService failed', e)
  }
}
