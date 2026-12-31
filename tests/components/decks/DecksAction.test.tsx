import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const push = vi.fn()

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/modules/decks/decks.action', () => ({ deleteDeckAction: vi.fn() }))
vi.mock('@/components/common/DeleteModal', () => ({
  default: ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="delete-modal" /> : null),
}))

import DecksAction from '@/components/decks/DecksAction'
import type { Deck } from '@/modules/decks/decks.schema'

const deck = { id: 'd1', visibility: 'private' } as unknown as Deck

describe('DecksAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows only the requested items and opens the QA page', () => {
    render(<DecksAction deck={deck} actions={['facts', 'qa']} />)
    expect(screen.queryByText('common.edit-deck')).toBeNull()
    expect(screen.queryByText('deck-menu.delete-deck')).toBeNull()
    fireEvent.click(screen.getByText('qa.title'))
    expect(push).toHaveBeenCalledWith('/decks/d1/qa')
    fireEvent.click(screen.getByText('common.add'))
    expect(push).toHaveBeenLastCalledWith('/decks/d1/facts')
  })

  it("opens this deck's statistics", () => {
    render(<DecksAction deck={deck} actions={['statistics']} />)
    fireEvent.click(screen.getByText('statistics.title'))
    expect(push).toHaveBeenCalledWith('/statistics?deck=d1')
  })

  it('opens sharing sheets through the callback', () => {
    const onOpenSheet = vi.fn()
    const actions = ['add-fact', 'publish', 'inbox', 'outbox', 'updates'] as const
    render(<DecksAction deck={deck} actions={[...actions]} onOpenSheet={onOpenSheet} />)
    for (const [label, kind] of [
      ['deck-menu.add-fact', 'add-fact'],
      ['deck-menu.publish-deck', 'publish'],
      ['deck-menu.contributions-inbox', 'inbox'],
      ['deck-menu.pending-outbox', 'outbox'],
      ['deck-menu.check-updates', 'updates'],
    ]) {
      fireEvent.click(screen.getByText(label))
      expect(onOpenSheet).toHaveBeenLastCalledWith(kind)
    }
    expect(push).not.toHaveBeenCalled()
  })

  it('offers autoplay only with a callback', () => {
    const onOpenAutoplay = vi.fn()
    const view = render(<DecksAction deck={deck} actions={[]} />)
    expect(screen.queryByText('study.autoplay-title')).toBeNull()
    view.rerender(<DecksAction deck={deck} actions={[]} onOpenAutoplay={onOpenAutoplay} />)
    fireEvent.click(screen.getByText('study.autoplay-title'))
    expect(onOpenAutoplay).toHaveBeenCalledTimes(1)
  })

  it('ignores sheet items without a callback', () => {
    render(<DecksAction deck={deck} actions={['publish']} />)
    fireEvent.click(screen.getByText('deck-menu.publish-deck'))
    expect(push).not.toHaveBeenCalled()
  })

  it('edits and confirms deletion', () => {
    render(<DecksAction deck={deck} actions={['edit', 'delete']} />)
    expect(screen.queryByText('qa.title')).toBeNull()
    fireEvent.click(screen.getByText('common.edit-deck'))
    expect(push).toHaveBeenCalledWith('/decks/d1/edit')
    fireEvent.click(screen.getByText('deck-menu.delete-deck'))
    expect(screen.getByTestId('delete-modal')).toBeTruthy()
  })
})
