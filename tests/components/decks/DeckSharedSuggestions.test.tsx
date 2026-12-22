import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const actions = vi.hoisted(() => ({
  getSharedFieldsAction: vi.fn(),
  setSharedSuggestionsAction: vi.fn(),
  getSharedSuggestionsAction: vi.fn(),
  acceptSharedSuggestionsAction: vi.fn(),
  dismissSharedSuggestionsAction: vi.fn(),
}))
const toast = vi.hoisted(() => ({ showSuccessToast: vi.fn(), showFailToast: vi.fn() }))

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    (values ? `${key}:${JSON.stringify(values)}` : key),
}))
vi.mock('@/lib/ui', () => toast)
vi.mock('@/modules/shared-suggestions/shared-suggestions.action', () => actions)
vi.mock('@/components/app/AppButton', async () => ({ default: (await import('../../helpers/heroui')).AppButtonMock }))

import DeckSharedSuggestions from '@/components/decks/DeckSharedSuggestions'

const summary = { open: 3, accepted: 1, dismissed: 0, withdrawn: 0 }
const add = {
  fact_id: 'f1', label: 'Word', aspect: 'audio', kind: 'add', status: 'open', preview: 'hola',
  signer: 'ada', source_deck: 's1', source_deck_name: 'Spanish',
  before: { audio: false }, after: { audio: true },
}
const replace = { ...add, fact_id: 'f2', kind: 'replace', before: { audio: true } }
const correct = {
  ...add, fact_id: 'f3', aspect: 'text', kind: 'correct', translation: ['Meaning', 'Note'],
  before: { audio: false, text: 'helo' }, after: { audio: false, text: 'hello' },
}
const bare = { ...correct, fact_id: 'f4', translation: undefined, preview: '', before: { audio: false }, after: { audio: false } }
const page = (items: unknown[], next_cursor?: string) => ({ success: true, data: { summary, items, next_cursor } })
const result = (over: Record<string, unknown[]> = {}) => ({
  success: true, data: { accepted: [{}], refreshed: [], withdrawn: [], failed: [], ...over },
})

describe('DeckSharedSuggestions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    for (const action of Object.values(actions)) action.mockReset()
    actions.getSharedFieldsAction.mockResolvedValue({ success: true, data: true })
  })

  it('shows each kind with its recordings, text and warnings', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue(page([add, replace, correct, bare]))
    const { container } = render(<DeckSharedSuggestions deckId="d1" />)
    expect(await screen.findByText('kind-add · Word')).toBeTruthy()
    expect(screen.getByText('kind-replace · Word')).toBeTruthy()
    expect(screen.getByText('no-recording')).toBeTruthy()
    const sources = [...container.querySelectorAll('audio')].map((a) => a.getAttribute('src'))
    expect(sources).toEqual([
      expect.stringContaining('fact_id=f1&label=Word&aspect=audio&side=after'),
      expect.stringContaining('fact_id=f2&label=Word&aspect=audio&side=before'),
      expect.stringContaining('fact_id=f2&label=Word&aspect=audio&side=after'),
    ])
    expect(screen.getByText('helo')).toBeTruthy()
    expect(screen.getByText('hello')).toBeTruthy()
    expect(screen.getByText(/unsigns/).textContent).toContain('Meaning, Note')
    expect(screen.getAllByText('—').length).toBeGreaterThan(2)
    expect(screen.getByText(/summary/).textContent).toContain('"open":3')
  })

  it('gives a reloaded recording a new url', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(1000)
      actions.getSharedSuggestionsAction.mockResolvedValue(page([add]))
      actions.acceptSharedSuggestionsAction.mockResolvedValue(result({ accepted: [], refreshed: [{}] }))
      const { container } = render(<DeckSharedSuggestions deckId="d1" />)
      await screen.findByText('kind-add · Word')
      const first = container.querySelector('audio')!.getAttribute('src')
      expect(first).toContain('rev=1000')

      vi.setSystemTime(2000)
      fireEvent.click(screen.getByText('accept'))
      await waitFor(() => expect(container.querySelector('audio')!.getAttribute('src')).toContain('rev=2000'))
    } finally {
      vi.useRealTimers()
    }
  })

  it('accepts one entry and reloads the list', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue(page([add]))
    actions.acceptSharedSuggestionsAction.mockResolvedValue(result())
    render(<DeckSharedSuggestions deckId="d1" />)
    await screen.findByText('kind-add · Word')
    fireEvent.click(screen.getByText('accept'))
    await waitFor(() => expect(toast.showSuccessToast).toHaveBeenCalledWith('accepted:{"count":1}'))
    expect(actions.acceptSharedSuggestionsAction).toHaveBeenCalledWith('d1', {
      scope: 'entry', fact_id: 'f1', label: 'Word', aspect: 'audio',
    })
    expect(actions.getSharedSuggestionsAction).toHaveBeenCalledTimes(2)
  })

  it('warns when entries changed or failed instead of claiming success', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue(page([add]))
    render(<DeckSharedSuggestions deckId="d1" />)
    await screen.findByText('kind-add · Word')
    actions.acceptSharedSuggestionsAction.mockResolvedValueOnce(result({ refreshed: [{}, {}] }))
    fireEvent.click(screen.getByText('accept-all:{"count":3}'))
    await waitFor(() => expect(toast.showFailToast).toHaveBeenCalledWith('accept-refreshed:{"count":2}'))
    expect(actions.acceptSharedSuggestionsAction).toHaveBeenCalledWith('d1', { scope: 'all' })
    toast.showSuccessToast.mockClear()
    actions.acceptSharedSuggestionsAction.mockResolvedValueOnce(result({ failed: [{}] }))
    fireEvent.click(screen.getByText('accept'))
    await waitFor(() => expect(toast.showFailToast).toHaveBeenCalledWith('accept-failed:{"count":1}'))
    // The accepted entry of that request is still acknowledged.
    expect(toast.showSuccessToast).toHaveBeenCalledWith('accepted:{"count":1}')
    actions.acceptSharedSuggestionsAction.mockResolvedValueOnce(result({ accepted: [], withdrawn: [{}] }))
    fireEvent.click(screen.getByText('accept'))
    await waitFor(() => expect(toast.showFailToast).toHaveBeenCalledWith('accept-withdrawn:{"count":1}'))
    actions.acceptSharedSuggestionsAction.mockResolvedValueOnce(result({ accepted: [] }))
    fireEvent.click(screen.getByText('accept'))
    await waitFor(() => expect(toast.showSuccessToast).toHaveBeenCalledWith('accepted:{"count":0}'))
  })

  it('reports every outcome of one accept', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue(page([add]))
    actions.acceptSharedSuggestionsAction.mockResolvedValue(
      result({ accepted: [], failed: [{}], refreshed: [{}], withdrawn: [{}] }),
    )
    render(<DeckSharedSuggestions deckId="d1" />)
    await screen.findByText('kind-add · Word')
    fireEvent.click(screen.getByText('accept-all:{"count":3}'))
    await waitFor(() => expect(toast.showFailToast).toHaveBeenCalledTimes(3))
    expect(toast.showSuccessToast).not.toHaveBeenCalled()
  })

  it('offers the intake switch while the list is still loading', async () => {
    actions.getSharedSuggestionsAction.mockReturnValue(new Promise(() => {}))
    render(<DeckSharedSuggestions deckId="d1" />)
    expect(await screen.findByRole('switch')).toBeTruthy()
  })

  it('reports a failed accept or dismiss and keeps the list', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue(page([add]))
    actions.acceptSharedSuggestionsAction.mockResolvedValue({ success: false, error: 'bad' })
    actions.dismissSharedSuggestionsAction.mockResolvedValue({ success: false })
    render(<DeckSharedSuggestions deckId="d1" />)
    await screen.findByText('kind-add · Word')
    fireEvent.click(screen.getByText('accept'))
    await waitFor(() => expect(toast.showFailToast).toHaveBeenCalledWith('bad'))
    fireEvent.click(screen.getByText('dismiss'))
    await waitFor(() => expect(toast.showFailToast).toHaveBeenCalledWith('operation-failed'))
    expect(actions.getSharedSuggestionsAction).toHaveBeenCalledTimes(1)
  })

  it('dismisses one entry and all entries', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue(page([add]))
    actions.dismissSharedSuggestionsAction.mockResolvedValue({ success: true, data: 1 })
    render(<DeckSharedSuggestions deckId="d1" />)
    await screen.findByText('kind-add · Word')
    fireEvent.click(screen.getByText('dismiss'))
    await waitFor(() => expect(toast.showSuccessToast).toHaveBeenCalledWith('dismissed:{"count":1}'))
    expect(actions.dismissSharedSuggestionsAction).toHaveBeenLastCalledWith('d1', {
      scope: 'entry', fact_id: 'f1', label: 'Word', aspect: 'audio',
    })
    fireEvent.click(screen.getByText('dismiss-all'))
    await waitFor(() => expect(actions.dismissSharedSuggestionsAction).toHaveBeenLastCalledWith('d1', { scope: 'all' }))
  })

  it('loads more without repeating entries, and reports a failed page', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValueOnce(page([add], 'f1:Word:audio'))
    render(<DeckSharedSuggestions deckId="d1" />)
    await screen.findByText('kind-add · Word')
    actions.getSharedSuggestionsAction.mockResolvedValueOnce({ success: false, error: '' })
    fireEvent.click(screen.getByText('load-more'))
    await waitFor(() => expect(toast.showFailToast).toHaveBeenCalledWith('load-failed'))
    actions.getSharedSuggestionsAction.mockResolvedValueOnce(page([add, replace]))
    fireEvent.click(screen.getByText('load-more'))
    await screen.findByText('kind-replace · Word')
    expect(actions.getSharedSuggestionsAction).toHaveBeenLastCalledWith('d1', 'f1:Word:audio')
    expect(screen.getAllByText('kind-add · Word')).toHaveLength(1)
    expect(screen.queryByText('load-more')).toBeNull()
  })

  it('keeps Load more on an empty page that has a next cursor', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue(page([], 'f1:Word:audio'))
    render(<DeckSharedSuggestions deckId="d1" />)
    expect(await screen.findByText('empty')).toBeTruthy()
    expect(screen.getByText('load-more')).toBeTruthy()
  })

  it('clears the pending state when a request rejects', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue(page([add]))
    render(<DeckSharedSuggestions deckId="d1" />)
    await screen.findByText('kind-add · Word')
    actions.acceptSharedSuggestionsAction.mockRejectedValueOnce(new Error('network'))
    fireEvent.click(screen.getByText('accept'))
    await waitFor(() => expect(toast.showFailToast).toHaveBeenCalledWith('operation-failed'))
    expect((screen.getByText('accept') as HTMLButtonElement).disabled).toBe(false)
  })

  it('shows an error with a retry when the first load rejects', async () => {
    actions.getSharedSuggestionsAction.mockRejectedValueOnce(new Error('network'))
    actions.getSharedSuggestionsAction.mockResolvedValue(page([]))
    render(<DeckSharedSuggestions deckId="d1" />)
    expect(await screen.findByText('load-failed')).toBeTruthy()
    fireEvent.click(screen.getByText('retry'))
    expect(await screen.findByText('empty')).toBeTruthy()
  })

  it('keeps the switch usable when only the list fails', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue({ success: false, error: 'down' })
    render(<DeckSharedSuggestions deckId="d1" />)
    expect(await screen.findByText('down')).toBeTruthy()
    actions.setSharedSuggestionsAction.mockResolvedValueOnce({ success: true, data: false })
    fireEvent.click(screen.getByRole('switch'))
    await waitFor(() => expect(actions.setSharedSuggestionsAction).toHaveBeenCalledWith('d1', false))
  })

  it('shows an empty state', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue(page([]))
    render(<DeckSharedSuggestions deckId="d1" />)
    expect(await screen.findByText('empty')).toBeTruthy()
    expect(screen.queryByText('dismiss-all')).toBeNull()
  })

  it('offers a retry when loading fails', async () => {
    actions.getSharedFieldsAction.mockResolvedValueOnce({ success: false, error: 'down' })
    actions.getSharedSuggestionsAction.mockResolvedValue(page([]))
    render(<DeckSharedSuggestions deckId="d1" />)
    expect(await screen.findByText('down')).toBeTruthy()
    fireEvent.click(screen.getByText('retry'))
    expect(await screen.findByText('empty')).toBeTruthy()
  })

  it('falls back to a generic load error', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue({ success: false })
    render(<DeckSharedSuggestions deckId="d1" />)
    expect(await screen.findByText('load-failed')).toBeTruthy()
  })

  it('switches suggestions off and on', async () => {
    actions.getSharedSuggestionsAction.mockResolvedValue(page([add]))
    render(<DeckSharedSuggestions deckId="d1" />)
    await screen.findByText('kind-add · Word')
    actions.setSharedSuggestionsAction.mockResolvedValueOnce({ success: true, data: false })
    fireEvent.click(screen.getByRole('switch'))
    await waitFor(() => expect(screen.queryByText('kind-add · Word')).toBeNull())
    expect(actions.setSharedSuggestionsAction).toHaveBeenLastCalledWith('d1', false)
    actions.setSharedSuggestionsAction.mockResolvedValueOnce({ success: true, data: true })
    fireEvent.click(screen.getByRole('switch'))
    await screen.findByText('kind-add · Word')
    actions.setSharedSuggestionsAction.mockResolvedValueOnce({ success: false })
    fireEvent.click(screen.getByRole('switch'))
    await waitFor(() => expect(toast.showFailToast).toHaveBeenCalledWith('operation-failed'))
  })
})
