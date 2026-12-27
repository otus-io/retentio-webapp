import type { DecksActionItem } from '@/components/decks/DecksAction'
import type { Deck } from '@/modules/decks/decks.schema'

/** The deck menu, as on mobile: own decks publish and review contributions; imports send and sync. */
export function deckMenuActions(deck: Deck): DecksActionItem[] {
  if (deck.source_deck_id) return ['facts', 'edit', 'statistics', 'outbox', 'updates', 'qa', 'delete']
  return ['facts', 'edit', 'statistics', 'publish', 'inbox', 'qa', 'delete']
}
