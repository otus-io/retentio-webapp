import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import DeckInbox from '@/components/decks/DeckInbox'

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('@/components/decks/DeckSharedSuggestions', () => ({
  default: ({ deckId }: { deckId: string }) => <div data-testid="verified">{deckId}</div>,
}))
vi.mock('@/components/decks/DeckContributionsInbox', () => ({
  default: ({ sourceDeckId }: { sourceDeckId: string }) => <div data-testid="learners">{sourceDeckId}</div>,
}))

describe('DeckInbox', () => {
  it('explains and shows both sections on a published deck', () => {
    render(<DeckInbox deckId="d1" published />)
    for (const text of ['verified-title', 'verified-help', 'learners-title', 'learners-help']) {
      expect(screen.getByText(text)).toBeTruthy()
    }
    expect(screen.getByTestId('verified').textContent).toBe('d1')
    expect(screen.getByTestId('learners').textContent).toBe('d1')
  })

  it('leaves out learners until the deck is published', () => {
    render(<DeckInbox deckId="d1" published={false} />)
    expect(screen.getByTestId('verified')).toBeTruthy()
    expect(screen.queryByTestId('learners')).toBeNull()
    expect(screen.queryByText('learners-title')).toBeNull()
  })
})
