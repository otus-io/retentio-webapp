import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: { count?: number }) =>
    values ? `${key}:${values.count}` : key,
}))
vi.mock('@/components/app/AppButton', async () => ({ default: (await import('../../helpers/heroui')).AppButtonMock }))

import CatalogContributors from '@/components/decks/CatalogContributors'
import type { DeckCatalogItem } from '@/modules/deck-sharing/deck-sharing.schema'

const deck = (over: Partial<DeckCatalogItem>): DeckCatalogItem => ({
  id: 'src-1',
  name: 'N5',
  owner: 'alice',
  fields: [],
  published_version: 1,
  fact_count: 3,
  published_at: '2026-05-22T12:00:00Z',
  ...over,
})

describe('CatalogContributors', () => {
  it('lists each name with what they contributed', () => {
    render(
      <CatalogContributors
        deck={deck({
          contributors: ['carol', 'bob'],
          contributor_count: 2,
          contributor_counts: { carol: { total: 3, new_clips: 2, text_edits: 1 }, bob: { total: 1 } },
          contributor_display_names: { carol: 'Carol M.' },
        })}
      />,
    )
    expect(screen.getByText('Carol M.')).toBeTruthy()
    expect(screen.getByText('kinds.new_clips 2 · kinds.text_edits 1')).toBeTruthy()
    expect(screen.getByText('@bob')).toBeTruthy()
    expect(screen.queryByText('contributors-show-all')).toBeNull()
  })

  it('shows the top three until expanded, then counts the rest', () => {
    render(<CatalogContributors deck={deck({ contributors: ['a1', 'a2', 'a3', 'a4', 'a5'], contributor_count: 12 })} />)
    expect(screen.getByText('@a3')).toBeTruthy()
    expect(screen.queryByText('@a4')).toBeNull()
    expect(screen.queryByText('contributors-others:7')).toBeNull()

    fireEvent.click(screen.getByText('contributors-show-all'))
    expect(screen.getByText('@a5')).toBeTruthy()
    expect(screen.getByText('contributors-others:7')).toBeTruthy()
    expect(screen.queryByText('contributors-show-all')).toBeNull()
  })

  it('counts people beyond a short list', () => {
    render(<CatalogContributors deck={deck({ contributors: ['bob'], contributor_count: 4 })} />)
    expect(screen.getByText('contributors-others:3')).toBeTruthy()
  })

  it('renders nothing for a deck without credits', () => {
    const { container } = render(<CatalogContributors deck={deck({})} />)
    expect(container.textContent).toBe('')
  })
})
