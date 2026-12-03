import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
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
    expect(screen.getByText('alice')).toBeTruthy()
  })
})
