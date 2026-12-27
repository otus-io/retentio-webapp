import AppError from '@/components/app/AppError'
import { getAllDecksService } from '@/modules/decks/decks.service'
import DecksList from '@/components/decks/DecksList'
import { parseUtcOffset } from '@/modules/cards/cards.schema'
import { dayAtOffset, UTC_OFFSET_COOKIE } from '@/utils/utc-offset'
import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'
import { cookies } from 'next/headers'

export default async function Page() {
  const utcOffset = parseUtcOffset((await cookies()).get(UTC_OFFSET_COOKIE)?.value)
  // Taken before loading, so a load that crosses midnight counts as the old day and reloads.
  const day = dayAtOffset(utcOffset)
  const { data, success, message } = await getAllDecksService(utcOffset)
  if(!success){
    return <AppError error={message} page />
  }
  return <DecksList data={data?.decks || []} utcOffset={utcOffset} day={day} />
}

export async function generateMetadata() {
  const t = await getTranslations()
  return {
    title: t('term.decks'),
    description: t('common.manage', { name: t('term.decks') }),
  } satisfies Metadata
}
