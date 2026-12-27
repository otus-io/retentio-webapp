import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const push = vi.fn()
const replace = vi.fn()

// Tabs show only the selected panel, unlike the shared mock.
vi.mock('@heroui/react', async () => {
  const { createContext, use } = await import('react')
  const base = (await import('../../helpers/heroui')).herouiMock()
  interface TabsValue { selectedKey: string, onSelectionChange: (key: string) => void }
  const TabsContext = createContext<TabsValue>({ selectedKey: '', onSelectionChange: () => {} })
  const Pass = ({ children }: { children: ReactNode }) => <div>{children}</div>
  const Tabs = Object.assign(
    ({ children, ...value }: TabsValue & { children: ReactNode }) => <TabsContext value={value}>{children}</TabsContext>,
    {
      ListContainer: Pass,
      List: Pass,
      Indicator: () => null,
      Tab: function Tab({ id, children }: { id: string, children: ReactNode }) {
        const { onSelectionChange } = use(TabsContext)
        return <button type="button" onClick={() => onSelectionChange(id)}>{children}</button>
      },
      Panel: function Panel({ id, children }: { id: string, children: ReactNode }) {
        return use(TabsContext).selectedKey === id ? <div>{children}</div> : null
      },
    },
  )
  return new Proxy(base, { get: (target, key) => (key === 'Tabs' ? Tabs : Reflect.get(target, key)) })
})
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => values ? `${key}:${JSON.stringify(values)}` : key,
  useFormatter: () => ({
    number: (v: number) => String(v),
    dateTime: (d: Date, o: { weekday?: string }) => (o.weekday ? `wd${d.getUTCDay()}` : d.toISOString().slice(0, 10)),
  }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace }) }))
vi.mock('@/components/app/AppSelect', async () => ({ default: (await import('../../helpers/heroui')).AppSelectMock }))
vi.mock('@/components/app/AppError', () => ({ default: ({ error }: { error: string }) => <div data-testid="error">{error}</div> }))
vi.mock('@/components/layout/LayoutPage', () => ({ default: ({ children }: { children: ReactNode }) => <main>{children}</main> }))

import StatisticsPanelBase from '@/components/statistics/StatisticsPanel'
import type { Deck } from '@/modules/decks/decks.schema'
import { summarizeReviewDays } from '@/modules/cards/cards.schema'

const decks = [{ id: 'd1', name: 'Spanish' }]

type PanelProps = ComponentProps<typeof StatisticsPanelBase>
const StatisticsPanel = (props: Omit<PanelProps, 'utcOffset' | 'timezone'> & Partial<PanelProps>) => (
  <StatisticsPanelBase utcOffset={0} timezone="UTC" {...props} />
)
const setBrowserOffset = (minutesEast: number) =>
  vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(-minutesEast)

describe('StatisticsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setBrowserOffset(0)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('reloads once in the browser time zone and keeps it when filtering', () => {
    setBrowserOffset(480)
    const empty = summarizeReviewDays([])
    const { rerender } = render(<StatisticsPanel decks={decks} deckId="d1" days={7} summary={empty} />)
    expect(replace).toHaveBeenCalledExactlyOnceWith('/statistics?deck=d1&days=7&utc_offset=480')

    rerender(
      <StatisticsPanel decks={decks} deckId="d1" days={7} utcOffset={480} timezone="UTC+08:00" summary={empty} />,
    )
    expect(replace).toHaveBeenCalledTimes(1)
    expect(screen.getByText('timezone-note:{"timezone":"UTC+08:00"}')).toBeTruthy()
    fireEvent.change(screen.getAllByRole('combobox')[1], { target: { value: '90' } })
    expect(push).toHaveBeenLastCalledWith('/statistics?deck=d1&days=90&utc_offset=480')
  })

  it('replaces an outdated offset with UTC', () => {
    render(<StatisticsPanel decks={decks} deckId={null} days={30} utcOffset={480} summary={summarizeReviewDays([])} />)
    expect(replace).toHaveBeenCalledExactlyOnceWith('/statistics?days=30&utc_offset=0')
  })

  it('does not reload when the server already used the browser time zone', () => {
    render(<StatisticsPanel decks={decks} deckId={null} days={30} summary={summarizeReviewDays([])} />)
    expect(replace).not.toHaveBeenCalled()
  })

  it('shows learning and remembered counts for one deck only', () => {
    const stats = { cards_count: 120, unseen_cards: 40, remembered_cards: 30, due_cards: 8 } as Deck['stats']
    const empty = summarizeReviewDays([])
    const { rerender } = render(
      <StatisticsPanel decks={decks} deckId="d1" days={30} stats={stats} summary={empty} />,
    )
    for (const [key, value] of [
      ['total-cards', '120'],
      ['new-cards', '40'],
      ['learning-cards', '50'],
      ['remembered-cards', '30'],
      ['due-cards', '8'],
    ]) {
      expect(screen.getByText(key).nextElementSibling?.textContent).toBe(value)
    }
    expect(screen.getByText('card-counts:{"deck":"Spanish"}')).toBeTruthy()
    rerender(<StatisticsPanel decks={decks} deckId={null} days={30} summary={empty} />)
    expect(screen.queryByText('total-cards')).toBeNull()
  })

  it('counts nothing as remembered when the server does not report it', () => {
    const stats = { cards_count: 10, unseen_cards: 4, due_cards: 0 } as Deck['stats']
    render(<StatisticsPanel decks={decks} deckId="d1" days={30} stats={stats} summary={null} />)
    expect(screen.getByText('learning-cards').nextElementSibling?.textContent).toBe('6')
    expect(screen.getByText('remembered-cards').nextElementSibling?.textContent).toBe('0')
  })

  it('opens on weekdays from Monday and switches to dates', () => {
    const summary = summarizeReviewDays([[{ day: '20260906', count: 4 }, { day: '20260907', count: 0 }]])
    const { container, rerender } = render(<StatisticsPanel decks={decks} deckId={null} days={7} summary={summary} />)
    expect(screen.getByText('period-reviews')).toBeTruthy()
    expect(screen.getAllByText(/^wd/).map((el) => el.textContent)).toEqual(['wd1', 'wd2', 'wd3', 'wd4', 'wd5', 'wd6', 'wd0'])
    expect(screen.queryByRole('img')).toBeNull()

    fireEvent.click(screen.getByText('daily-activity'))
    rerender(<StatisticsPanel decks={decks} deckId="d1" days={7} summary={summary} />)
    expect(screen.getByText('2026-09-06: reviews-count:{"count":4}')).toBeTruthy()
    expect(screen.queryByText('wd0')).toBeNull()
    expect(screen.getByText('timezone-note:{"timezone":"UTC"}')).toBeTruthy()
    expect(container.querySelectorAll('[style*="height"]')).toHaveLength(2)
  })

  it('names no time zone when no reviews were loaded', () => {
    render(<StatisticsPanel decks={[]} deckId={null} days={30} timezone={undefined} summary={summarizeReviewDays([])} />)
    expect(screen.queryByText(/timezone-note/)).toBeNull()
  })

  it('says when there is no activity', () => {
    render(<StatisticsPanel decks={decks} deckId="d1" days={30} summary={summarizeReviewDays([])} />)
    expect(screen.getByText('no-activity')).toBeTruthy()
    expect(screen.queryByText('weekday-distribution')).toBeNull()
  })

  it('navigates when the deck or range changes', () => {
    render(<StatisticsPanel decks={decks} deckId="d1" days={30} summary={summarizeReviewDays([])} />)
    const [deckSelect, rangeSelect] = screen.getAllByRole('combobox')
    fireEvent.change(rangeSelect, { target: { value: '90' } })
    expect(push).toHaveBeenLastCalledWith('/statistics?deck=d1&days=90&utc_offset=0')
    fireEvent.change(deckSelect, { target: { value: '__all__' } })
    expect(push).toHaveBeenLastCalledWith('/statistics?days=90&utc_offset=0')
    fireEvent.change(deckSelect, { target: { value: 'd1' } })
    expect(push).toHaveBeenLastCalledWith('/statistics?deck=d1&days=90&utc_offset=0')
  })

  it('keeps both filters when they change before navigation lands', () => {
    const empty = summarizeReviewDays([])
    const { rerender } = render(<StatisticsPanel decks={decks} deckId={null} days={30} summary={empty} />)
    const [deckSelect, rangeSelect] = screen.getAllByRole('combobox')
    fireEvent.change(rangeSelect, { target: { value: '90' } })
    fireEvent.change(deckSelect, { target: { value: 'd1' } })
    expect(push).toHaveBeenLastCalledWith('/statistics?deck=d1&days=90&utc_offset=0')

    // The days change lands first; picking 7 days before the deck lands must keep deck d1.
    rerender(<StatisticsPanel decks={decks} deckId={null} days={90} summary={empty} />)
    fireEvent.change(screen.getAllByRole('combobox')[1], { target: { value: '7' } })
    expect(push).toHaveBeenLastCalledWith('/statistics?deck=d1&days=7&utc_offset=0')

    rerender(<StatisticsPanel decks={decks} deckId="d1" days={7} summary={empty} />)
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: '__all__' } })
    expect(push).toHaveBeenLastCalledWith('/statistics?days=7&utc_offset=0')
  })

  it('warns about partial data', () => {
    render(<StatisticsPanel decks={decks} deckId={null} days={30} summary={summarizeReviewDays([])} partial />)
    expect(screen.getByTestId('error').textContent).toBe('partial-load')
  })

  it('shows empty and error states', () => {
    const { unmount } = render(<StatisticsPanel decks={[]} deckId={null} days={30} summary={null} />)
    expect(screen.getByText('no-decks')).toBeTruthy()
    expect(screen.queryByTestId('error')).toBeNull()
    unmount()
    render(<StatisticsPanel decks={decks} deckId={null} days={30} summary={null} />)
    expect(screen.getByTestId('error').textContent).toBe('load-failed')
  })
})
