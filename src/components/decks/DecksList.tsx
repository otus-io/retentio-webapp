'use client'

import type { DeckSharingStatus } from '@/modules/deck-sharing/deck-sharing.schema'
import type { Deck } from '@/modules/decks/decks.schema'
import { getDeckSharingStatusesAction } from '@/modules/deck-sharing/deck-sharing.action'
import { useTranslations } from 'next-intl'
import { FolderOpen, CircleQuestionMark } from 'lucide-react'
import DecksCard from '@/components/decks/DecksCard'
import AppLink from '@/components/app/AppLink'
import { DecksSearch } from '@/components/decks/DecksSearch'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import Fuse from 'fuse.js'
import DeckCreateButton from '@/components/decks/DeckCreateButton'
import DeckImportButton from '@/components/decks/DeckImportButton'
import LayoutPage from '@/components/layout/LayoutPage'
import AppTooltip from '@/components/app/AppTooltip'
import { useRouter } from 'next/navigation'
import { canLoadDecksAction } from '@/modules/decks/decks.action'
import { browserUtcOffset, dayAtOffset, UTC_OFFSET_COOKIE } from '@/utils/utc-offset'

/** How often the sharing badges are re-checked, as in the mobile app */
const SHARING_POLL_MS = 60_000
/** How often an open list checks whether the day has changed */
const DAY_CHECK_MS = 60_000
/** Refreshes per day and time zone, so a wrong device clock does not reload the list forever */
const MAX_DAY_REFRESHES = 3

export default function DecksList({
  data,
  utcOffset,
  day,
}: {
  data: Deck[]
  /** Offset the server used for today's reviews */
  utcOffset: number
  /** Day the server counted as today, `YYYY-MM-DD` */
  day: string
}) {
  const t = useTranslations()
  const router = useRouter()
  const [sharing, setSharing] = useState<Record<string, DeckSharingStatus>>({})
  const latestCheck = useRef(0)
  // Re-check when decks change (added, removed, published, synced), not on every identical refresh.
  const deckKey = data.map((d) => `${d.id}:${d.published_version}:${d.source_version ?? ''}:${d.updated_at}`)
    .join(',')

  // Badges load after the list renders and re-check every minute while the tab is visible.
  useEffect(() => {
    let cancelled = false
    const check = () => {
      if (document.visibilityState === 'hidden') return
      const id = ++latestCheck.current
      getDeckSharingStatusesAction()
        // Only the newest check may update the badges; a failed one keeps the previous badges.
        .then((next) => {
          if (!cancelled && id === latestCheck.current) setSharing(next)
        })
        .catch(() => {})
    }
    check()
    const timer = window.setInterval(check, SHARING_POLL_MS)
    document.addEventListener('visibilitychange', check)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [deckKey])

  const refreshes = useRef({ key: '', count: 0 })
  // Reload when today's counts are for another time zone, or for a day that has ended.
  useEffect(() => {
    let cancelled = false
    const refreshToday = () => {
      if (document.visibilityState === 'hidden') return
      const offset = browserUtcOffset()
      const today = dayAtOffset(offset)
      if (offset === utcOffset && today === day) return
      const key = `${today} ${offset}`
      if (refreshes.current.key !== key) refreshes.current = { key, count: 0 }
      if (refreshes.current.count >= MAX_DAY_REFRESHES) return
      // A failed refresh would replace the list with an error page, so keep the list and try again later.
      canLoadDecksAction()
        .then((canLoad) => {
          if (cancelled || !canLoad) return
          refreshes.current.count += 1
          document.cookie = `${UTC_OFFSET_COOKIE}=${offset}; path=/; max-age=31536000; samesite=lax`
          router.refresh()
        })
        .catch(() => {})
    }
    refreshToday()
    const timer = window.setInterval(refreshToday, DAY_CHECK_MS)
    document.addEventListener('visibilitychange', refreshToday)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshToday)
    }
  }, [router, utcOffset, day])

  const [keywords, setKeywords] = useState('')
  const deferredQuery = useDeferredValue(keywords)

  const fuse = useMemo(() => {
    return new Fuse(data, { keys: ['name'] })
  }, [data])

  const results = useMemo(() => {
    if (!deferredQuery) return data
    return fuse.search(deferredQuery)
      .map((result) => result.item)
  }, [fuse, deferredQuery, data])

  return (
    <LayoutPage
      breadcrumbs={[
        { href: '/decks', title: t('term.decks') },
      ]}
    >
      <div className="md:flex gap-2 items-center my-2">
        <div className="flex flex-1 items-center gap-2  pl-1  ">
          <div className="flex items-center gap-1">
            <span className="text-foreground text-base font-semibold">
              {t('common.all', { name: t('term.decks'), count: data.length })}
            </span>
            <AppTooltip content={ <p>{t('common.what-is', { name: t('term.decks') })}</p>}>
              <AppLink className="hover:text-accent" href="/guide/key-concepts/decks">
                <CircleQuestionMark className="size-4" />
              </AppLink>
            </AppTooltip>
          </div>
        </div>

        <div className="flex mt-2 md:mt-0 md:ml-auto items-center gap-2 min-w-0 ml-0 ">
          <DecksSearch
            value={keywords}
            setValue={setKeywords}
          />
          <DeckImportButton />
          <DeckCreateButton />
        </div>
      </div>

      {
        results.length === 0
          ? (
            <div className="flex flex-col items-center justify-center gap-4 py-10 text-muted">
              <FolderOpen size={48} />
              <p>{t('common.no-data')}</p>
            </div>
          )
          : (
            <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
              {
                results.map((item) => {
                  return (
                    <DecksCard
                      highlight={deferredQuery}
                      key={item.id}
                      deck={item}
                      sharing={sharing[item.id]}
                    />
                  )
                })
              }
            </div>
          )}
    </LayoutPage>
  )
}





