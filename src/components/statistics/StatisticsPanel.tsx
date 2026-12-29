'use client'

import AppError from '@/components/app/AppError'
import AppSelect from '@/components/app/AppSelect'
import LayoutPage from '@/components/layout/LayoutPage'
import { REVIEW_RANGES, type ReviewSummary, reviewDayToDate } from '@/modules/cards/cards.schema'
import type { Deck } from '@/modules/decks/decks.schema'
import { browserUtcOffset } from '@/utils/utc-offset'
import { Card, Tabs, Tooltip } from '@heroui/react'
import { useFormatter, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

const ALL_DECKS = '__all__'
/** Monday first, as indexes into `ReviewSummary.weekdays` */
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0]

interface StatisticsPanelProps {
  decks: { id: string, name: string }[]
  deckId: string | null
  days: number
  /** Offset the server used for calendar days */
  utcOffset: number
  /** Missing when no reviews were loaded */
  timezone?: string
  /** Card counts of the selected deck */
  stats?: Deck['stats']
  summary: ReviewSummary | null
  /** Some decks failed to load, so totals are understated */
  partial?: boolean
}

export default function StatisticsPanel({
  decks, deckId, days, utcOffset, timezone, stats, summary, partial = false,
}: StatisticsPanelProps) {
  const t = useTranslations('statistics')
  const format = useFormatter()
  const router = useRouter()
  // Kept here so the choice survives a range or deck change.
  const [chart, setChart] = useState('weekday')

  // Filter changes made before the previous navigation lands, so consecutive changes keep each other.
  const pending = useRef<{ deck?: string | null, days?: number }>({})
  useEffect(() => {
    // Forget a pending value only once the page shows it, so in-flight changes survive earlier ones landing.
    if (pending.current.deck !== undefined && (pending.current.deck ?? null) === deckId) delete pending.current.deck
    if (pending.current.days === days) delete pending.current.days
  }, [deckId, days])

  const hrefFor = (deck: string | null, range: number) => {
    const params = new URLSearchParams()
    if (deck) params.set('deck', deck)
    params.set('days', String(range))
    // Always sent, even 0, so it wins over an older cookie.
    params.set('utc_offset', String(browserUtcOffset()))
    return `/statistics?${params}`
  }

  // The server cannot see the browser's time zone, so reload once with it.
  useEffect(() => {
    if (browserUtcOffset() !== utcOffset) router.replace(hrefFor(deckId, days))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- filter changes already carry the offset
  }, [utcOffset])

  const navigate = (next: { deck?: string | null, days?: number }) => {
    pending.current = { ...pending.current, ...next }
    const deck = pending.current.deck === undefined ? deckId : pending.current.deck
    router.push(hrefFor(deck, pending.current.days ?? days))
  }

  const formatDay = (day: string) => format.dateTime(reviewDayToDate(day), {
    dateStyle: 'medium',
    timeZone: 'UTC',
  })

  const weekdayLabel = (index: number) => format.dateTime(new Date(Date.UTC(2024, 0, 7 + index)), {
    weekday: 'short',
    timeZone: 'UTC',
  })

  const remembered = stats?.remembered_cards ?? 0
  const maxDay = Math.max(1, ...(summary?.days.map((d) => d.count) ?? []))
  const maxWeekday = Math.max(1, ...(summary?.weekdays ?? []))

  return (
    <LayoutPage breadcrumbs={[{ href: '/statistics', title: t('title') }]}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <AppSelect
            label={t('deck-filter')}
            items={[{ id: ALL_DECKS, name: t('all-decks') }, ...decks]}
            value={deckId ?? ALL_DECKS}
            onChange={(key) => navigate({ deck: key && key !== ALL_DECKS ? String(key) : null })}
          />
          <AppSelect
            className="w-40"
            label={t('range')}
            items={REVIEW_RANGES.map((d) => ({ id: String(d), name: t('range-days', { count: d }) }))}
            value={String(days)}
            onChange={(key) => navigate({ days: Number(key) })}
          />
        </div>

        {stats && (
          <Card className="gap-3 p-4">
            <Card.Title className="truncate">{t('card-counts', { deck: decks.find((d) => d.id === deckId)?.name ?? '' })}</Card.Title>
            <dl className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              {([
                ['total-cards', stats.cards_count],
                ['new-cards', stats.unseen_cards],
                ['learning-cards', stats.cards_count - stats.unseen_cards - remembered],
                ['remembered-cards', remembered],
                ['due-cards', stats.due_cards],
              ] as const).map(([key, value]) => (
                <div key={key} className="flex flex-col gap-1">
                  <dt className="text-xs text-muted">{t(key)}</dt>
                  <dd className="text-2xl font-semibold tabular-nums">{format.number(value)}</dd>
                </div>
              ))}
            </dl>
          </Card>
        )}

        {decks.length === 0 && <p className="text-muted">{t('no-decks')}</p>}
        {decks.length > 0 && !summary && <AppError error={t('load-failed')} />}
        {partial && <AppError error={t('partial-load')} />}

        {summary && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {([
                ['period-reviews', summary.total],
                ['today-reviews', summary.today],
                ['active-days', summary.activeDays],
                ['daily-average', summary.average],
              ] as const).map(([key, value]) => (
                <Card key={key} className="gap-1 p-4">
                  <span className="text-xs text-muted">{t(key)}</span>
                  <span className="text-2xl font-semibold tabular-nums">{format.number(value)}</span>
                </Card>
              ))}
            </div>

            <Card className="gap-3 p-4">
              {summary.total === 0
                ? <p className="py-8 text-center text-sm text-muted">{t('no-activity')}</p>
                : (
                  <Tabs selectedKey={chart} onSelectionChange={(key) => setChart(String(key))}>
                    <Tabs.ListContainer>
                      <Tabs.List aria-label={t('title')}>
                        <Tabs.Tab id="weekday">{t('weekday-distribution')}<Tabs.Indicator /></Tabs.Tab>
                        <Tabs.Tab id="date">{t('daily-activity')}<Tabs.Indicator /></Tabs.Tab>
                      </Tabs.List>
                    </Tabs.ListContainer>
                    <Tabs.Panel id="weekday" className="flex flex-col gap-2 pt-3">
                      {WEEKDAYS.map((index) => (
                        <div key={index} className="flex items-center gap-3 text-sm">
                          <span className="w-10 text-muted">{weekdayLabel(index)}</span>
                          <div className="h-3 flex-1 overflow-hidden rounded-full bg-border/50">
                            <div
                              className="h-full rounded-full bg-progress"
                              style={{ width: `${(summary.weekdays[index] / maxWeekday) * 100}%` }}
                            />
                          </div>
                          <span className="w-12 text-right tabular-nums">{format.number(summary.weekdays[index])}</span>
                        </div>
                      ))}
                    </Tabs.Panel>
                    <Tabs.Panel id="date" className="pt-3">
                      <div className="flex h-40 items-end gap-px" role="img" aria-label={t('daily-activity')}>
                        {summary.days.map((d) => (
                          <Tooltip key={d.day} delay={0}>
                            <Tooltip.Trigger className="flex h-full flex-1 items-end">
                              <div
                                className="w-full rounded-t-sm bg-progress"
                                style={{ height: `${(d.count / maxDay) * 100}%`, minHeight: d.count ? 2 : 0 }}
                              />
                            </Tooltip.Trigger>
                            <Tooltip.Content>
                              {formatDay(d.day)}: {t('reviews-count', { count: d.count })}
                            </Tooltip.Content>
                          </Tooltip>
                        ))}
                      </div>
                    </Tabs.Panel>
                  </Tabs>
                )}
            </Card>

            {timezone && <p className="text-xs text-muted">{t('timezone-note', { timezone })}</p>}
          </>
        )}
      </div>
    </LayoutPage>
  )
}
