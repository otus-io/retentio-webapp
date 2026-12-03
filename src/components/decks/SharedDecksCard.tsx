'use client'
import AppLink from '@/components/app/AppLink'
import type { DeckCatalogItem } from '@/modules/deck-sharing/deck-sharing.schema'
import type { CardVariants } from '@heroui/react'
import { Card, Chip } from '@heroui/react'
import { User, Layers, CalendarDays } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useCallback, useMemo } from 'react'
import { useFormatter } from 'next-intl'
import { userLabel } from '@/utils/string'
import QaVerifiedBadge from '@/components/decks/QaVerifiedBadge'

const MAX_TAGS = 2

interface SharedDecksCardProps {
  deck: DeckCatalogItem
  variant?: CardVariants['variant']
}

export default function SharedDecksCard({
  deck,
  variant = 'default',
}: SharedDecksCardProps) {
  const router = useRouter()
  const t = useTranslations()
  const format = useFormatter()

  const publishedAt = useMemo(
    () => format.dateTime(new Date(deck.published_at), { dateStyle: 'medium' }),
    [deck.published_at, format],
  )

  const tags = deck.deck_tag_names ?? []

  const handleClick = useCallback(() => {
    router.push(`/decks/shared/${deck.id}`)
  }, [deck.id, router])

  return (
    <Card
      variant={variant}
      onClick={handleClick}
    >
      <Card.Header>
        <div className="flex items-center justify-between gap-2">
          <Card.Title className="flex flex-1 min-w-0 items-center gap-1">
            <AppLink
              onClick={(e) => { e.stopPropagation() }}
              href={`/decks/shared/${deck.id}`}
              className="min-w-0 text-base font-semibold tracking-tight text-foreground hover:text-accent
                transition-colors line-clamp-1"
            >
              {deck.name}
            </AppLink>
            {deck.qa_verified && (
              <span onClick={(e) => { e.stopPropagation() }}>
                <QaVerifiedBadge />
              </span>
            )}
          </Card.Title>
          <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
            <Layers className="size-3 text-accent" />
            <span>{t('deck-sharing.cards-count', { count: deck.card_count ?? deck.fact_count })}</span>
          </div>
        </div>
      </Card.Header>

      <Card.Content className="pt-0 space-y-2.5">
        {tags.length > 0
          ? (
            <div className="flex items-center gap-1.5">
              {tags.slice(0, MAX_TAGS).map((tag) => <Chip key={tag} size="sm" variant="soft">{tag}</Chip>)}
              {tags.length > MAX_TAGS && (
                <span className="text-xs text-muted">
                  {t('deck-sharing.more-tags', { count: tags.length - MAX_TAGS })}
                </span>
              )}
            </div>
          )
          : deck.description && (
            <p className="text-sm text-muted-foreground line-clamp-2">
              {deck.description}
            </p>
          )}

        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5 min-w-0">
            <User className="size-3 shrink-0" />
            <span className="shrink-0">{t('deck-sharing.creator')}:</span>
            <span className="font-medium text-foreground truncate">
              {userLabel(deck.owner, deck.owner_display_name)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <CalendarDays className="size-3 shrink-0" />
            <span>{t('deck-sharing.updated-on', { date: publishedAt })}</span>
          </div>
        </div>
      </Card.Content>
    </Card>
  )
}
