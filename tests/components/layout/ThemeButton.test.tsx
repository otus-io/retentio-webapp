import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { createContext, useContext, type ComponentProps, type ReactNode } from 'react'

const setTheme = vi.fn()
const theme = vi.hoisted(() => ({ current: 'forest' as string | undefined }))
const Selected = createContext(false)
const Menu = createContext<{ selected: Set<string>; select?: (keys: Set<string>) => void }>({ selected: new Set() })

vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: theme.current, setTheme }) }))
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('@/components/app/ClientOnly', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('lucide-react', () => ({
  Check: () => <span data-testid="check" />,
  Moon: () => <span data-testid="moon" />,
  Sun: () => <span data-testid="sun" />,
  TreePine: () => <span data-testid="tree" />,
}))
vi.mock('@heroui/react', () => ({
  Button: ({ children, 'aria-label': label }: ComponentProps<'button'>) => <button aria-label={label}>{children}</button>,
  Label: ({ children, className }: ComponentProps<'span'>) => <span className={className}>{children}</span>,
  Dropdown: Object.assign(({ children }: { children: ReactNode }) => <div>{children}</div>, {
    Popover: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    Menu: ({ children, selectedKeys, onSelectionChange }: {
      children: ReactNode; selectedKeys: Set<string>; onSelectionChange: (keys: Set<string>) => void
    }) => (
      <Menu.Provider value={{ selected: selectedKeys, select: onSelectionChange }}>
        <button onClick={() => onSelectionChange(new Set())}>clear</button>
        {children}
      </Menu.Provider>
    ),
    Section: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    Item: function Item({ id, children }: { id: string; children: ReactNode }) {
      const { selected, select } = useContext(Menu)
      return (
        <Selected.Provider value={selected.has(id)}>
          <div role="menuitemradio" aria-checked={selected.has(id)} onClick={() => select?.(new Set([id]))}>{children}</div>
        </Selected.Provider>
      )
    },
    ItemIndicator: function ItemIndicator({ children }: { children: (p: { isSelected: boolean }) => ReactNode }) {
      return <>{children({ isSelected: useContext(Selected) })}</>
    },
  }),
}))

import ThemeButton from '@/components/layout/ThemeButton'

describe('ThemeButton', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    theme.current = 'forest'
  })

  it.each([['forest', 'tree'], ['light', 'sun'], ['dark', 'moon']])('shows and checks the %s theme', (value, icon) => {
    theme.current = value
    render(<ThemeButton />)
    expect(within(screen.getByRole('button', { name: 'guide-sidebar.change-theme' })).getByTestId(icon)).toBeDefined()
    const checked = screen.getAllByRole('menuitemradio', { checked: true })
    expect(checked).toHaveLength(1)
    expect(checked[0].textContent).toBe(`theme.${value}`)
    expect(within(checked[0]).getByTestId('check')).toBeDefined()
    expect(screen.getAllByTestId('check')).toHaveLength(1)
  })

  it('switches to the chosen theme', () => {
    render(<ThemeButton />)
    fireEvent.click(screen.getByText('theme.dark'))
    expect(setTheme).toHaveBeenCalledExactlyOnceWith('dark')
  })

  it('ignores an empty selection', () => {
    render(<ThemeButton />)
    fireEvent.click(screen.getByText('clear'))
    expect(setTheme).not.toHaveBeenCalled()
  })

  it('falls back to the Forest icon before a theme is known', () => {
    theme.current = undefined
    render(<ThemeButton />)
    expect(within(screen.getByRole('button', { name: 'guide-sidebar.change-theme' })).getByTestId('tree')).toBeDefined()
    expect(screen.queryByRole('menuitemradio', { checked: true })).toBeNull()
  })
})
