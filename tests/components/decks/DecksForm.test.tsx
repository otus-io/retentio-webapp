import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({ useLocale: () => 'en', useTranslations: () => (key: string) => key }))
vi.mock('@/modules/decks/decks.action', () => ({
  createDeckAction: vi.fn(),
  updateDeckAction: vi.fn(),
  updateImportedDeckAction: vi.fn(),
}))
vi.mock('@/components/tags/TagPicker', () => ({ default: () => null }))
vi.mock('@/components/app/AppBreadcrumbs', () => ({ default: () => null }))
vi.mock('@/components/app/AppButton', () => ({
  default: ({ children, onClick, isDisabled }: { children?: React.ReactNode, onClick?: () => void, isDisabled?: boolean }) => (
    <button type="button" onClick={onClick} disabled={isDisabled}>{children}</button>
  ),
}))
vi.mock('@/components/app/AppInput', () => ({
  default: ({ name, defaultValue, isReadOnly }: { name?: string, defaultValue?: string, isReadOnly?: boolean }) => (
    <input name={name} defaultValue={defaultValue} readOnly={isReadOnly} data-testid={name} />
  ),
}))

import DecksForm from '@/components/decks/DecksForm'
import { updateDeckAction } from '@/modules/decks/decks.action'
import type { Deck } from '@/modules/decks/decks.schema'

const deck = (over: Record<string, unknown> = {}) =>
  ({ id: 'd1', name: 'Spanish', fields: ['Word', 'Meaning'], rate: 20, tags: [], ...over }) as unknown as Deck

const tagValues = () => screen.getAllByTestId('field_tags').map((i) => (i as HTMLInputElement).value)

describe('DecksForm field tags', () => {
  it('offers an empty tag per field on a new deck, and one for each added field', () => {
    render(<DecksForm type="create" data={null} />)
    expect(tagValues()).toEqual(['', ''])
    fireEvent.click(screen.getByText('common.add'))
    expect(tagValues()).toEqual(['', '', ''])
  })

  it('fills the tags of an existing deck by column', () => {
    render(<DecksForm type="update" data={deck({ field_tags: ['ja'] })} />)
    expect(tagValues()).toEqual(['ja', ''])
  })

  it('treats a deck without tags as untagged', () => {
    render(<DecksForm type="update" data={deck()} />)
    expect(tagValues()).toEqual(['', ''])
  })

  it('does not offer tags on an imported deck', () => {
    render(<DecksForm type="update" data={deck({ source_deck_id: 's1' })} />)
    expect(screen.queryAllByTestId('field_tags')).toHaveLength(0)
  })

  it('records the saved tags of an own deck so an unchanged save can leave them out', () => {
    const { container } = render(<DecksForm type="update" data={deck({ field_tags: ['ja'] })} />)
    const saved = [...container.querySelectorAll('input[name="saved_field_tags"]')]
    expect(saved.map((i) => (i as HTMLInputElement).value)).toEqual(['ja', ''])
  })

  it('stops trusting the saved tags once a save was refused', async () => {
    vi.mocked(updateDeckAction).mockResolvedValue({
      success: false,
      error: 'boom',
      data: { name: 'Spanish', fields: ['Word', 'Meaning'], field_tags: ['ja', ''], rate: 20, submissionId: 'again' },
    } as never)
    const { container } = render(<DecksForm type="update" data={deck({ field_tags: ['ja'] })} />)
    fireEvent.submit(container.querySelector('form')!)
    await waitFor(() => expect(container.querySelectorAll('input[name="saved_field_tags"]')).toHaveLength(0))
    expect(tagValues()).toEqual(['ja', ''])
  })

  it('records nothing on a new or imported deck', () => {
    const created = render(<DecksForm type="create" data={null} />)
    expect(created.container.querySelectorAll('input[name="saved_field_tags"]')).toHaveLength(0)
    created.unmount()
    const imported = render(<DecksForm type="update" data={deck({ source_deck_id: 's1' })} />)
    expect(imported.container.querySelectorAll('input[name="saved_field_tags"]')).toHaveLength(0)
  })

  it('lets a new deck drop any column, but an update only the last', () => {
    const created = render(<DecksForm type="create" data={null} />)
    fireEvent.click(screen.getByText('common.add'))
    expect((screen.getAllByText('common.remove') as HTMLButtonElement[]).map((b) => b.disabled)).toEqual([false, false, false])
    created.unmount()

    render(<DecksForm type="update" data={deck({ fields: ['A', 'B', 'C'] })} />)
    const buttons = screen.getAllByText('common.remove') as HTMLButtonElement[]
    expect(buttons.map((b) => b.disabled)).toEqual([true, true, false])
    fireEvent.click(buttons[2])
    expect((screen.getAllByText('common.remove') as HTMLButtonElement[]).map((b) => b.disabled)).toEqual([true, true])
  })
})
