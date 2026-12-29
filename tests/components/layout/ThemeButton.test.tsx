import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'

const setTheme = vi.fn()
const theme = vi.hoisted(() => ({ current: 'light' }))

vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: theme.current, setTheme }) }))
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('@/components/app/ClientOnly', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('lucide-react', () => ({
  Moon: () => <span data-testid="moon" />,
  TreePine: () => <span data-testid="tree" />,
}))
vi.mock('@heroui/react', () => ({
  Button: ({ children, onPress, 'aria-label': label }: {
    children: ReactNode; onPress: () => void; 'aria-label': string
  }) => <button aria-label={label} onClick={onPress}>{children}</button>,
}))

import ThemeButton from '@/components/layout/ThemeButton'

describe('ThemeButton', () => {
  beforeEach(() => vi.clearAllMocks())

  // `forest` is the old saved name of Forest Dark.
  it.each([
    ['light', 'tree', 'light', 'dark'],
    ['dark', 'moon', 'dark', 'light'],
    ['forest', 'moon', 'dark', 'light'],
  ])('with %s, shows the %s icon and switches with one click', (current, icon, name, next) => {
    theme.current = current
    render(<ThemeButton />)
    const button = screen.getByRole('button', { name: `guide-sidebar.change-theme (theme.${name})` })
    expect(within(button).getByTestId(icon)).toBeDefined()
    fireEvent.click(button)
    expect(setTheme).toHaveBeenCalledExactlyOnceWith(next)
  })
})
