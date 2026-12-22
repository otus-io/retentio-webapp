'use client'

import DeckContributionsInbox from '@/components/decks/DeckContributionsInbox'
import DeckSharedSuggestions from '@/components/decks/DeckSharedSuggestions'
import { useTranslations } from 'next-intl'

function SectionHeader({ title, help }: { title: string, help: string }) {
  return (
    <div className="px-1">
      <h3 className="font-semibold">{title}</h3>
      <p className="text-xs text-muted">{help}</p>
    </div>
  )
}

/**
 * Everything waiting on a deck: verified matches from trusted signers, then, once the deck is published,
 * what its learners sent.
 */
export default function DeckInbox({ deckId, published }: { deckId: string, published: boolean }) {
  const t = useTranslations('inbox')
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <SectionHeader title={t('verified-title')} help={t('verified-help')} />
        <DeckSharedSuggestions deckId={deckId} />
      </section>
      {published && (
        <section className="flex flex-col gap-3 border-t border-border/60 pt-4">
          <SectionHeader title={t('learners-title')} help={t('learners-help')} />
          <DeckContributionsInbox sourceDeckId={deckId} />
        </section>
      )}
    </div>
  )
}
