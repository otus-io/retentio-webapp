import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const actions = vi.hoisted(() => ({
  getNextCardAction: vi.fn(),
  reviewCardAction: vi.fn(),
  hideCardAction: vi.fn(),
  deleteCardAction: vi.fn(),
  getPostponePreviewAction: vi.fn(),
  postponeReviewsAction: vi.fn(),
}))
const push = vi.fn()
const refresh = vi.fn()
const getDeckSharingStatusAction = vi.hoisted(() => vi.fn(async () => null as unknown))
const submitReport = vi.fn()
const toast = vi.fn()
const failToast = vi.fn()
const flagFact = vi.fn()

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => values ? `${key}:${JSON.stringify(values)}` : key,
  useFormatter: () => ({ number: (v: number, o: { unit: string }) => `${v} ${o.unit}` }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }))
vi.mock('@/modules/cards/cards.action', () => actions)
vi.mock('@/modules/deck-sharing/deck-sharing.action', () => ({ getDeckSharingStatusAction }))
vi.mock('@/modules/contributions/contributions.action', () => ({
  submitReportContributionAction: (...a: unknown[]) => submitReport(...a),
}))
vi.mock('@/lib/ui', () => ({
  showSuccessToast: (m: string) => toast(m),
  showFailToast: (m: string) => failToast(m),
}))
vi.mock('@/modules/quality/quality.action', () => ({
  flagFactForRecheckAction: (...a: unknown[]) => flagFact(...a),
}))
vi.mock('@/components/app/AppButton', async () => ({ default: (await import('../../helpers/heroui')).AppButtonMock }))
vi.mock('@/components/app/AppSelect', async () => ({ default: (await import('../../helpers/heroui')).AppSelectMock }))
vi.mock('@/components/app/AppTextarea', () => ({
  default: ({ label, value, onChange }: { label: string, value: string, onChange: (v: string) => void }) => (
    <textarea aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}))
vi.mock('@/components/app/AppError', () => ({
  default: ({ error }: { error?: string | null }) => (error ? <div data-testid="error">{error}</div> : null),
}))
vi.mock('@/components/layout/LayoutPage', () => ({
  default: ({ children, actions }: { children: ReactNode, actions?: ReactNode }) => <main>{actions}{children}</main>,
}))
vi.mock('@/components/decks/DecksAction', () => ({
  default: ({ actions, onOpenSheet }: { actions: string[], onOpenSheet: (k: string) => void }) => (
    <button type="button" onClick={() => onOpenSheet('publish')}>{`deck-menu:${actions.join(',')}`}</button>
  ),
}))
vi.mock('@/components/decks/DeckSharingSheet', () => ({
  default: ({ kind, onClose }: { kind: string, onClose: () => void }) => (
    <button type="button" data-testid="deck-sheet" onClick={onClose}>{kind}</button>
  ),
}))
vi.mock('@/components/facts/FactsAudioPlayButton', () => ({
  default: ({ mediaId }: { mediaId: string }) => <button type="button" data-testid="audio">{mediaId}</button>,
}))
vi.mock('@/components/study/StudyEditFactModal', () => ({
  default: (
    { factId, onSaved, setIsOpen }: { factId: string, onSaved: () => void, setIsOpen: (v: boolean) => void },
  ) => (
    <div data-testid="edit-fact-modal">
      {factId}
      <button type="button" onClick={() => { setIsOpen(false); onSaved() }}>save-fact</button>
    </div>
  ),
}))
vi.mock('@/components/study/StudyCardMedia', () => ({
  default: ({ kind, url }: { kind: string, url: string }) => <span data-testid={kind}>{url}</span>,
}))

import StudySession from '@/components/study/StudySession'
import type { Deck } from '@/modules/decks/decks.schema'

const deck = {
  id: 'd1',
  name: 'Spanish',
  fields: ['Word', 'Meaning'],
} as unknown as Deck
const tags = [{ id: 't1', name: 'verbs', description: '' }] as never

const now = 1_700_000_000
const card = {
  id: 'c1',
  fact_id: 'f1',
  template: [[0], [1]],
  last_review: now - 2000,
  due_date: now - 1000,
  hidden: false,
  created_at: 0,
  front: [{ field: 'Word', text: 'hola', audio: 'https://x/api/media/a1?v=2' }],
  back: [{ text: 'hello', image: 'https://x/api/media/i1' }, { video: 'https://x/api/media/v1' }, { image: 'https://x/api/media/i2' }],
}

function withCard(c: unknown = card, stats: unknown = { due_cards: 5 }) {
  return { success: true, data: { card: c ? { card: c } : {}, stats, meta: {} } }
}


configure({ asyncUtilTimeout: 5000 })

/** Taps the interval scale (optionally at `value`); the release commits the review after a short pause. */
async function tapScale(value?: number) {
  const slider = await screen.findByLabelText('next-review') as HTMLInputElement
  await waitFor(() => expect(slider.disabled).toBe(false))
  if (value !== undefined) fireEvent.change(slider, { target: { value: String(value) } })
  fireEvent.pointerDown(slider)
  fireEvent.mouseUp(slider)
}

function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => { resolve = r })
  return { promise, resolve }
}

/** jsdom has no AnimationEvent, so React may listen for the prefixed name; fire both. */
function endAnimation(el: Element) {
  fireEvent.animationEnd(el)
  fireEvent(el, new Event('webkitAnimationEnd', { bubbles: true }))
}

// The back stays mounted (so its media is ready before the flip) but is inert and hidden from assistive tech.
const expectBackHidden = () => {
  const face = screen.getByText('hello').closest('[aria-hidden]')!
  expect(face.getAttribute('aria-hidden')).toBe('true')
  expect(face.hasAttribute('inert')).toBe(true)
}
/** The flip card's wrapper, which carries the enter animation and the hidden-while-leaving state. */
const cardWrapper = () => screen.getByText('hide-card').closest('.absolute.inset-0')!

async function clickWhenEnabled(text: string) {
  const el = await screen.findByText(text)
  await waitFor(() => expect((screen.getByText(text) as HTMLButtonElement).disabled).toBe(false))
  fireEvent.click(screen.getByText(text))
  return el
}

describe('StudySession', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(Date, 'now').mockReturnValue(now * 1000)
  })

  it('shows the front, reveals the back and submits the chosen interval', async () => {
    actions.getNextCardAction.mockResolvedValueOnce(withCard()).mockResolvedValueOnce(withCard(null))
    actions.reviewCardAction.mockResolvedValue({ success: true })
    render(<StudySession deck={deck} tags={tags} />)

    expect(await screen.findByText('hola')).toBeTruthy()
    expect(screen.getByTestId('audio').textContent).toBe('a1')
    expectBackHidden()
    expect(screen.getByText('due-progress:{"cleared":0,"target":5,"percent":"0%"}')).toBeTruthy()

    await clickWhenEnabled('show-answer')
    expect(screen.getByText('hello')).toBeTruthy()
    expect(screen.getAllByTestId('image')).toHaveLength(2)
    expect(screen.getByTestId('video')).toBeTruthy()

    // overdue, interval 1000 → default 2000s, range 500..4000; no numbers and no Next button at rest
    const slider = screen.getByLabelText('next-review') as HTMLInputElement
    expect(slider.value).toBe('2000')
    expect(screen.queryByText('8.3 minute')).toBeNull()
    expect(screen.queryByText('next')).toBeNull()

    await tapScale(3000)
    await waitFor(() => expect(actions.reviewCardAction).toHaveBeenCalledWith({ deckId: 'd1', cardId: 'c1', interval: 3000 }))
    expect(await screen.findByText('caught-up-title')).toBeTruthy()
    expect(screen.getByText('due-progress:{"cleared":1,"target":5,"percent":"20%"}')).toBeTruthy()
  })

  it('filters by tag and reloads when caught up', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard(null, null))
    render(<StudySession deck={deck} tags={tags} />)
    expect(await screen.findByText('caught-up-title')).toBeTruthy()
    expect(actions.getNextCardAction).toHaveBeenLastCalledWith('d1', 'due', undefined)
    expect(screen.queryByText('todays-due')).toBeNull()

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 't1' } })
    await waitFor(() => expect(actions.getNextCardAction).toHaveBeenLastCalledWith('d1', 'due', 't1'))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '' } })
    await waitFor(() => expect(actions.getNextCardAction).toHaveBeenLastCalledWith('d1', 'due', undefined))

    await waitFor(() => expect((screen.getByText('reload') as HTMLButtonElement).disabled).toBe(false))
    const calls = actions.getNextCardAction.mock.calls.length
    await clickWhenEnabled('reload')
    await waitFor(() => expect(actions.getNextCardAction.mock.calls.length).toBe(calls + 1))
  })

  it('hides the tag filter for decks without tags and shows load errors', async () => {
    actions.getNextCardAction.mockResolvedValue({ success: false, error: 'Deck not found' })
    render(<StudySession deck={deck} tags={[]} />)
    expect(await screen.findByTestId('error')).toBeTruthy()
    expect(screen.getByTestId('error').textContent).toBe('Deck not found')
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('shows an empty error string when the action gives none', async () => {
    actions.getNextCardAction.mockResolvedValue({ success: false })
    render(<StudySession deck={deck} tags={tags} />)
    await waitFor(() => expect(actions.getNextCardAction).toHaveBeenCalled())
    expect(screen.queryByText('hola')).toBeNull()
  })

  it('hides a card without counting it as studied', async () => {
    actions.getNextCardAction.mockResolvedValueOnce(withCard()).mockResolvedValue(withCard(null))
    actions.hideCardAction.mockResolvedValue({ success: true })
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    fireEvent.click(screen.getByText('hide-card'))
    await waitFor(() => expect(actions.hideCardAction).toHaveBeenCalledWith({ deckId: 'd1', cardId: 'c1' }))
    expect(await screen.findByText('caught-up-title')).toBeTruthy()
    expect(screen.getByText('due-progress:{"cleared":0,"target":5,"percent":"0%"}')).toBeTruthy()
  })

  it('reports a failed mutation and keeps the card', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard())
    actions.hideCardAction.mockResolvedValueOnce({ success: false, error: 'nope' }).mockResolvedValueOnce({ success: false })
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    fireEvent.click(screen.getByText('hide-card'))
    expect((await screen.findByTestId('error')).textContent).toBe('nope')
    await waitFor(() => expect((screen.getByText('show-answer') as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(screen.getByText('hide-card'))
    await waitFor(() => expect(screen.queryByTestId('error')).toBeNull())
    expect(actions.getNextCardAction).toHaveBeenCalledTimes(1)
  })

  it('locks the tag filter while a request is pending', async () => {
    let resolve!: (v: unknown) => void
    actions.getNextCardAction.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    render(<StudySession deck={deck} tags={tags} />)
    await waitFor(() => expect((screen.getByRole('combobox') as HTMLSelectElement).disabled).toBe(true))
    await act(async () => resolve(withCard()))
    await screen.findByText('hola')
    expect((screen.getByRole('combobox') as HTMLSelectElement).disabled).toBe(false)
  })

  it('retries loading after a review without submitting it again', async () => {
    actions.getNextCardAction
      .mockResolvedValueOnce(withCard())
      .mockResolvedValueOnce({ success: false, error: 'boom' })
      .mockResolvedValueOnce(withCard(null))
    actions.reviewCardAction.mockResolvedValue({ success: true })
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    await clickWhenEnabled('show-answer')
    await tapScale()

    expect((await screen.findByTestId('error')).textContent).toBe('boom')
    expect(screen.queryByText('hola')).toBeNull()
    expect(screen.queryByLabelText('next-review')).toBeNull()
    await clickWhenEnabled('common.retry')
    expect(await screen.findByText('caught-up-title')).toBeTruthy()
    expect(actions.reviewCardAction).toHaveBeenCalledTimes(1)
  })

  it('flips the card by click or the keyboard flip button, but not from controls inside it', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard())
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    const flipButton = screen.getByRole('button', { name: 'flip-card' })
    expect(flipButton.className).toContain('sr-only')

    fireEvent.click(screen.getByTestId('audio'))
    expectBackHidden()
    fireEvent.click(screen.getByText('hola'))
    expect(screen.getByText('hello')).toBeTruthy()
    expect(screen.getByText('hard')).toBeTruthy()
    expect(screen.queryByText('show-answer')).toBeNull()

    expect(flipButton.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(flipButton)
    expectBackHidden()
    expect(flipButton.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(screen.getByText('hola'))
    fireEvent.click(screen.getByText('hello'))
    expectBackHidden()
    expect(screen.getByText('show-answer')).toBeTruthy()
  })

  it('starts a new progress target when the tag filter changes', async () => {
    actions.getNextCardAction
      .mockResolvedValueOnce(withCard(card, { due_cards: 50 }))
      .mockResolvedValueOnce(withCard(card, { due_cards: 5 }))
    render(<StudySession deck={deck} tags={tags} />)
    expect(await screen.findByText('due-progress:{"cleared":0,"target":50,"percent":"0%"}')).toBeTruthy()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 't1' } })
    expect(await screen.findByText('due-progress:{"cleared":0,"target":5,"percent":"0%"}')).toBeTruthy()
  })

  it('counts only reviews made under the current tag filter', async () => {
    actions.getNextCardAction
      .mockResolvedValueOnce(withCard(card, { due_cards: 50 }))
      .mockResolvedValueOnce(withCard({ ...card, id: 'c2' }, { due_cards: 49 }))
      .mockResolvedValueOnce(withCard(card, { due_cards: 5 }))
    actions.reviewCardAction.mockResolvedValue({ success: true })
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    await clickWhenEnabled('show-answer')
    await tapScale()
    expect(await screen.findByText('due-progress:{"cleared":1,"target":50,"percent":"2%"}')).toBeTruthy()
    await waitFor(() => expect((screen.getByRole('combobox') as HTMLSelectElement).disabled).toBe(false))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 't1' } })
    expect(await screen.findByText('due-progress:{"cleared":0,"target":5,"percent":"0%"}')).toBeTruthy()
  })

  it('offers the deck menu in the header, like the mobile study app bar', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard())
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    const menu = screen.getByText('deck-menu:facts,edit,statistics,publish,inbox,qa,delete')
    fireEvent.click(menu)
    expect(screen.getByTestId('deck-sheet').textContent).toBe('publish')
    fireEvent.click(screen.getByTestId('deck-sheet'))
    expect(screen.queryByTestId('deck-sheet')).toBeNull()
  })

  it('shows what is new on the deck, like the mobile deck screen, and refreshes it after a sheet', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard())
    getDeckSharingStatusAction
      .mockResolvedValueOnce({ flash: true, openContributions: true })
      .mockResolvedValueOnce({ flash: false, openContributions: false })
    render(<StudySession deck={{ ...deck, published_version: 2 } as Deck} tags={tags} />)
    expect(getDeckSharingStatusAction).toHaveBeenCalledWith('d1')
    fireEvent.click(await screen.findByLabelText('deck-menu.publish-update'))
    expect(screen.getByTestId('deck-sheet').textContent).toBe('publish')
    expect(screen.getByLabelText('deck-menu.contributions-inbox')).toBeTruthy()
    fireEvent.click(screen.getByTestId('deck-sheet'))
    await waitFor(() => expect(screen.queryByLabelText('deck-menu.publish-update')).toBeNull())
    expect(screen.queryByLabelText('deck-menu.contributions-inbox')).toBeNull()
    expect(getDeckSharingStatusAction).toHaveBeenCalledTimes(2)
  })

  it('ignores a deck status that arrives after leaving the screen', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard())
    let resolve: (v: unknown) => void = () => {}
    getDeckSharingStatusAction.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    const { unmount } = render(<StudySession deck={{ ...deck, published_version: 2 } as Deck} tags={tags} />)
    await screen.findByText('hola')
    unmount()
    await act(async () => resolve({ flash: true, openContributions: false }))
    expect(screen.queryByLabelText('deck-menu.publish-update')).toBeNull()
  })

  it('measures progress against the due count at session start', async () => {
    actions.getNextCardAction
      .mockResolvedValueOnce(withCard(card, { due_cards: 300 }))
      .mockResolvedValueOnce(withCard({ ...card, id: 'c2' }, { due_cards: 297 }))
    actions.reviewCardAction.mockResolvedValue({ success: true })
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    await clickWhenEnabled('show-answer')
    await tapScale()
    expect(await screen.findByText('due-progress:{"cleared":3,"target":300,"percent":"1%"}')).toBeTruthy()
  })

  it('shows two decimals below one percent', async () => {
    actions.getNextCardAction
      .mockResolvedValueOnce(withCard(card, { due_cards: 400 }))
      .mockResolvedValueOnce(withCard({ ...card, id: 'c2' }, { due_cards: 401 }))
    actions.reviewCardAction.mockResolvedValue({ success: true })
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    await clickWhenEnabled('show-answer')
    await tapScale()
    expect(await screen.findByText('due-progress:{"cleared":1,"target":400,"percent":"0.25%"}')).toBeTruthy()
  })

  it('edits the current fact in place and reloads the card', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard())
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    expect(screen.queryByTestId('edit-fact-modal')).toBeNull()
    fireEvent.click(screen.getByText('edit-fact'))
    expect(screen.getByTestId('edit-fact-modal').textContent).toContain('f1')
    expect(push).not.toHaveBeenCalled()
    expect(screen.queryByText('report-issue')).toBeNull()

    fireEvent.click(screen.getByText('save-fact'))
    await waitFor(() => expect(actions.getNextCardAction).toHaveBeenCalledTimes(2))
    expect(screen.queryByTestId('edit-fact-modal')).toBeNull()
  })

  it('checks for changes to publish after a fact is saved', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard())
    getDeckSharingStatusAction
      .mockResolvedValueOnce({ flash: false, openContributions: false })
      .mockResolvedValueOnce({ flash: true, openContributions: false })
    render(<StudySession deck={{ ...deck, published_version: 2 } as Deck} tags={tags} />)
    await screen.findByText('hola')
    expect(screen.queryByLabelText('deck-menu.publish-update')).toBeNull()
    fireEvent.click(screen.getByText('edit-fact'))
    fireEvent.click(screen.getByText('save-fact'))
    expect(await screen.findByLabelText('deck-menu.publish-update')).toBeTruthy()
    expect(getDeckSharingStatusAction).toHaveBeenCalledTimes(2)
  })

  it('deletes a card after confirmation', async () => {
    actions.getNextCardAction.mockResolvedValueOnce(withCard()).mockResolvedValue(withCard(null))
    actions.deleteCardAction.mockResolvedValue({ success: true })
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    fireEvent.click(screen.getAllByText('delete-card')[0])
    fireEvent.click(screen.getByText('dismiss'))
    expect(screen.queryByText('delete-card-confirm')).toBeNull()
    fireEvent.click(screen.getAllByText('delete-card')[0])
    expect(screen.getByText('delete-card-confirm')).toBeTruthy()
    fireEvent.click(screen.getAllByText('delete-card').at(-1)!)
    await waitFor(() => expect(actions.deleteCardAction).toHaveBeenCalledWith({ deckId: 'd1', cardId: 'c1' }))
    expect(screen.queryByText('delete-card-confirm')).toBeNull()
  })

  it('treats a front-only card as having no back', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard({ ...card, back: [] }))
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    await clickWhenEnabled('show-answer')
    expect(screen.queryByText('hello')).toBeNull()
  })

  it('lets the author flag the current fact for a recheck', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard())
    flagFact.mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: false, error: 'offline' })
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    const statusLoads = getDeckSharingStatusAction.mock.calls.length
    fireEvent.click(screen.getByText('flag-recheck'))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('qa.flag-recheck-done'))
    expect(flagFact).toHaveBeenCalledWith('d1', 'f1')
    fireEvent.click(screen.getByText('flag-recheck'))
    await waitFor(() => expect(failToast).toHaveBeenCalledWith('offline'))
    expect(getDeckSharingStatusAction.mock.calls.length).toBe(statusLoads + 1)
    const lost = new Error('no connection')
    flagFact.mockRejectedValueOnce(lost)
    fireEvent.click(screen.getByText('flag-recheck'))
    await waitFor(() => expect(failToast).toHaveBeenCalledWith(lost))
    expect(actions.getNextCardAction).toHaveBeenCalledTimes(1)
  })

  it('lets importers report an issue on the current fact', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard())
    submitReport.mockResolvedValue({ success: true })
    render(<StudySession deck={{ ...deck, source_deck_id: 'src' } as Deck} tags={tags} />)
    await screen.findByText('hola')
    expect(screen.queryByText('flag-recheck')).toBeNull()
    fireEvent.click(screen.getByText('report-issue'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    await act(async () => {
      fireEvent.click(screen.getByText('submit'))
    })
    expect(submitReport).toHaveBeenCalledWith(
      { importDeckId: 'd1', factId: 'f1', data: { message: 'report-kind-audio' } },
      null,
      expect.any(FormData),
    )
    expect(toast).toHaveBeenCalledWith('report-sent')
  })

  it('opens the fact editor when an importer chooses to fix it themselves', async () => {
    actions.getNextCardAction.mockResolvedValue(withCard())
    render(<StudySession deck={{ ...deck, source_deck_id: 'src' } as Deck} tags={tags} />)
    await screen.findByText('hola')
    fireEvent.click(screen.getByText('report-issue'))
    fireEvent.click(screen.getByText('report-fix-yourself'))
    expect(screen.getByTestId('edit-fact-modal').textContent).toContain('f1')
    expect(submitReport).not.toHaveBeenCalled()
  })

  it('resets card media state when the next card loads', async () => {
    const second = { ...card, id: 'c2', front: [{ text: 'adiós' }] }
    actions.getNextCardAction.mockResolvedValueOnce(withCard()).mockResolvedValue(withCard(second))
    actions.reviewCardAction.mockResolvedValue({ success: true })
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    await clickWhenEnabled('show-answer')
    await tapScale()
    expect(await screen.findByText('adiós')).toBeTruthy()
    // the new card starts hidden again (fresh card subtree)
    expect(screen.getByText('show-answer')).toBeTruthy()
  })

  it('flies a hard pick off to the left and shows the next card underneath until it loads', async () => {
    const second = { ...card, id: 'c2', front: [{ text: 'adiós' }] }
    const first = { success: true, data: { card: { card, next_card: { ...second, urgency: 1 } }, stats: null, meta: {} } }
    const review = deferred<unknown>()
    const reload = deferred<unknown>()
    actions.getNextCardAction.mockResolvedValueOnce(first).mockReturnValueOnce(reload.promise)
    actions.reviewCardAction.mockReturnValue(review.promise)
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    expect(cardWrapper().className).toContain('card-enter')
    await clickWhenEnabled('show-answer')

    await tapScale(1000)
    await waitFor(() => expect(actions.reviewCardAction).toHaveBeenCalled())
    const leaving = screen.getByTestId('leaving-card')
    expect(leaving.className).toContain('card-exit-left')
    expect(cardWrapper().className).toContain('invisible')
    expect(screen.getByText('adiós')).toBeTruthy()

    // slow network: the fly-away ends before the review answers; the reviewed card must not bounce back
    endAnimation(within(leaving).getByText('hello'))
    expect(screen.getByTestId('leaving-card')).toBeTruthy()
    endAnimation(leaving)
    expect(screen.queryByTestId('leaving-card')).toBeNull()
    expect(cardWrapper().className).toContain('invisible')
    expect(screen.getByText('adiós')).toBeTruthy()

    await act(async () => review.resolve({ success: true }))
    expect(screen.getByText('adiós')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()

    await act(async () => reload.resolve(withCard(second)))
    expect(screen.getAllByText('adiós')).toHaveLength(1)
    expect(cardWrapper().className).not.toContain('card-enter')
  })

  it('keeps the card stage and answer area through a slow reload with no card underneath', async () => {
    const second = { ...card, id: 'c2', front: [{ text: 'adiós' }] }
    const review = deferred<unknown>()
    const reload = deferred<unknown>()
    actions.getNextCardAction.mockResolvedValueOnce(withCard()).mockReturnValueOnce(reload.promise)
    actions.reviewCardAction.mockReturnValue(review.promise)
    const { container } = render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    await clickWhenEnabled('show-answer')
    await tapScale()
    await waitFor(() => expect(screen.getByTestId('leaving-card')).toBeTruthy())
    await act(async () => review.resolve({ success: true }))
    endAnimation(screen.getByTestId('leaving-card'))

    // The reload is still on its way and nothing is underneath: the stage stays, with the spinner inside it.
    expect(screen.queryByTestId('leaving-card')).toBeNull()
    expect(container.querySelector('.h-28')).toBeTruthy()
    expect(screen.getByRole('status').parentElement!.className).toContain('absolute')

    await act(async () => reload.resolve(withCard(second)))
    expect(await screen.findByText('adiós')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('flies an easy pick off to the right and restores the card when the review fails', async () => {
    const review = deferred<unknown>()
    actions.getNextCardAction.mockResolvedValue(withCard())
    actions.reviewCardAction.mockReturnValue(review.promise)
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    await clickWhenEnabled('show-answer')

    await tapScale()
    await waitFor(() => expect(screen.getByTestId('leaving-card').className).toContain('card-exit-right'))

    await act(async () => review.resolve({ success: false, error: 'nope' }))
    expect(screen.getByTestId('error').textContent).toBe('nope')
    expect(screen.queryByTestId('leaving-card')).toBeNull()
    expect(cardWrapper().className).not.toContain('invisible')
  })

  it('does not show the last review preview while a hide reloads', async () => {
    const second = { ...card, id: 'c2', front: [{ text: 'adiós' }] }
    const first = { success: true, data: { card: { card, next_card: { ...second, urgency: 1 } }, stats: null, meta: {} } }
    const reload = deferred<unknown>()
    actions.getNextCardAction
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(withCard(second))
      .mockReturnValueOnce(reload.promise)
    actions.reviewCardAction.mockResolvedValue({ success: true })
    actions.hideCardAction.mockResolvedValue({ success: true })
    render(<StudySession deck={deck} tags={tags} />)
    await screen.findByText('hola')
    await clickWhenEnabled('show-answer')
    await tapScale(1000)
    await waitFor(() => expect(cardWrapper().className).not.toContain('invisible'))
    expect(screen.getAllByText('adiós')).toHaveLength(1)

    fireEvent.click(screen.getByText('hide-card'))
    await waitFor(() => expect(actions.hideCardAction).toHaveBeenCalledWith({ deckId: 'd1', cardId: 'c2' }))
    await waitFor(() => expect(actions.getNextCardAction).toHaveBeenCalledTimes(3))
    expect(screen.queryByText('adiós')).toBeNull()
    await act(async () => reload.resolve(withCard(null)))
    expect(await screen.findByText('caught-up-title')).toBeTruthy()
  })
})
