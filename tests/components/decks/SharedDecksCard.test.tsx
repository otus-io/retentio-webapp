import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${Object.values(values).join(',')}` : key,
  useFormatter: () => ({ dateTime: () => 'date' }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/components/app/AppLink', () => ({ default: ({ children }: { children: ReactNode }) => <a>{children}</a> }))

import SharedDecksCard from '@/components/decks/SharedDecksCard'
import type { DeckCatalogItem } from '@/modules/deck-sharing/deck-sharing.schema'

const deck: DeckCatalogItem = {
  id: 'src-1',
  name: 'N5',
  owner: 'alice',
  fields: [],
  published_version: 1,
  fact_count: 3,
  published_at: '2026-05-22T12:00:00Z',
}

describe('SharedDecksCard', () => {
  it('names the creator by display name, or username without one', () => {
    const { unmount } = render(<SharedDecksCard deck={{ ...deck, owner_display_name: 'Alice T.' }} />)
    expect(screen.getByText('Alice T.')).toBeTruthy()
    expect(screen.queryByText('alice')).toBeNull()
    unmount()

    render(<SharedDecksCard deck={deck} />)
    expect(screen.getByText('@alice')).toBeTruthy()
  })

  it('shows the card count, badge, update date and at most two tags', () => {
    render(
      <SharedDecksCard
        deck={{ ...deck, card_count: 6, qa_verified: true, deck_tag_names: ['a', 'b', 'c'], description: 'Core' }}
      />,
    )
    expect(screen.getByText('deck-sharing.cards-count:6')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'qa-verified' })).toBeTruthy()
    expect(screen.getByText('deck-sharing.updated-on:date')).toBeTruthy()
    expect(screen.getByText('b')).toBeTruthy()
    expect(screen.queryByText('c')).toBeNull()
    expect(screen.getByText('deck-sharing.more-tags:1')).toBeTruthy()
    expect(screen.queryByText('Core')).toBeNull()
  })

  it('keeps a tap on the QA badge from reaching the card, which opens the deck', () => {
    const cardClick = vi.fn()
    render(
      <div onClick={cardClick}>
        <SharedDecksCard deck={{ ...deck, qa_verified: true }} />
      </div>,
    )
    fireEvent.click(screen.getByRole('img', { name: 'qa-verified' }))
    expect(cardClick).not.toHaveBeenCalled()
  })

  it('falls back to the entry count and the description', () => {
    const { unmount } = render(<SharedDecksCard deck={{ ...deck, deck_tag_names: ['a'], description: 'Core' }} />)
    expect(screen.getByText('deck-sharing.cards-count:3')).toBeTruthy()
    expect(screen.queryByText('deck-sharing.more-tags:1')).toBeNull()
    expect(screen.queryByRole('img', { name: 'qa-verified' })).toBeNull()
    unmount()

    render(<SharedDecksCard deck={{ ...deck, description: 'Core' }} />)
    expect(screen.getByText('Core')).toBeTruthy()
  })
})
