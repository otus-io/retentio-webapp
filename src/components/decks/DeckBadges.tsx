'use client'
import type { DeckSheetKind } from '@/components/decks/DeckSharingSheet'
import type { DeckSharingStatus } from '@/modules/deck-sharing/deck-sharing.schema'
import type { Deck } from '@/modules/decks/decks.schema'
import { Inbox, RefreshCw, Share2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

/** Icon that only shows when there is something to act on, with a dot like the mobile app's badge. */
function DeckBadge({ label, onPress, children }: { label: string, onPress: () => void, children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="relative rounded-full p-1.5 text-muted transition-colors hover:bg-default hover:text-foreground"
      onClick={onPress}
    >
      {children}
      <span className="absolute right-1 top-1 size-1.5 rounded-full bg-danger" />
    </button>
  )
}

interface DeckBadgesProps {
  deck: Deck
  sharing?: DeckSharingStatus
  onOpenSheet: (kind: DeckSheetKind) => void
}

/** What is new on a deck, as on mobile: source updates, unpublished changes, open contributions and suggestions. */
export default function DeckBadges({ deck, sharing, onOpenSheet }: DeckBadgesProps) {
  const t = useTranslations()
  const imported = !!deck.source_deck_id
  const publishedSource = !imported && deck.published_version > 0
  return (
    <>
      {publishedSource && (sharing?.openContributions || sharing?.openSuggestions) && (
        <DeckBadge label={t('deck-menu.contributions-inbox')} onPress={() => onOpenSheet('inbox')}>
          <Inbox className="size-4" />
        </DeckBadge>
      )}
      {publishedSource && sharing?.flash && (
        <DeckBadge label={t('deck-menu.publish-update')} onPress={() => onOpenSheet('publish')}>
          <Share2 className="size-4" />
        </DeckBadge>
      )}
      {imported && sharing?.flash && (
        <DeckBadge label={t('deck-menu.check-updates')} onPress={() => onOpenSheet('updates')}>
          <RefreshCw className="size-4" />
        </DeckBadge>
      )}
    </>
  )
}
