import AppError from '@/components/app/AppError'
import StatisticsPanel from '@/components/statistics/StatisticsPanel'
import { getReviewsByDayService } from '@/modules/cards/cards.service'
import { parseUtcOffset, REVIEW_RANGES, summarizeReviewDays } from '@/modules/cards/cards.schema'
import { getAllDecksService } from '@/modules/decks/decks.service'
import { UTC_OFFSET_COOKIE } from '@/utils/utc-offset'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { cookies } from 'next/headers'

export default async function Page(props: PageProps<'/statistics'>) {
  const searchParams = await props.searchParams
  const decksResponse = await getAllDecksService()
  if (!decksResponse.success) {
    return <AppError error={decksResponse.message} page />
  }
  const decks = decksResponse.data.decks ?? []
  const requestedDays = Number(searchParams.days)
  const days = (REVIEW_RANGES as readonly number[]).includes(requestedDays) ? requestedDays : 30
  const utcOffset = parseUtcOffset(searchParams.utc_offset ?? (await cookies()).get(UTC_OFFSET_COOKIE)?.value)
  const deck = decks.find((d) => d.id === searchParams.deck)
  const deckId = deck?.id ?? null
  const targets = deckId ? [deckId] : decks.map((d) => d.id)
  const responses = await Promise.all(targets.map((id) => getReviewsByDayService(id, days, utcOffset)))
  const loaded = responses.flatMap((r) => r.success ? [r.data] : [])
  const loadFailed = targets.length > 0 && loaded.length === 0

  return (
    <StatisticsPanel
      decks={decks.map((d) => ({ id: d.id, name: d.name }))}
      deckId={deckId}
      days={days}
      utcOffset={utcOffset}
      timezone={loaded[0]?.timezone ?? 'UTC'}
      stats={deck?.stats}
      summary={loadFailed ? null : summarizeReviewDays(loaded.map((r) => r.days), days)}
      partial={!loadFailed && loaded.length < targets.length}
    />
  )
}

export async function generateMetadata() {
  const t = await getTranslations()
  return {
    title: t('statistics.title'),
  } satisfies Metadata
}
