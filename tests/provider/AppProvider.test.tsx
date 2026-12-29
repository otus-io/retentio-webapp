import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AppProvider } from '@/provider/AppProvider'

vi.mock('@heroui/react', () => ({ ToastProvider: () => null }))
vi.mock('@/context/BreakpointContext', () => ({
  BreakpointProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

describe('AppProvider', () => {
  afterEach(() => vi.unstubAllGlobals())

  function renderWithSavedTheme(saved: string | null) {
    vi.stubGlobal('localStorage', { getItem: () => saved, setItem: vi.fn() })
    vi.stubGlobal('matchMedia', () => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn() }))
    render(<AppProvider>content</AppProvider>)
  }

  it.each([
    ['no saved theme', null, 'dark'],
    ['a saved Forest', 'light', 'light'],
    ['a saved Forest Dark', 'dark', 'dark'],
    ['Forest Dark saved under its old name', 'forest', 'dark'],
  ])('applies the right theme for %s', (_, saved, applied) => {
    renderWithSavedTheme(saved)
    expect(screen.getByText('content')).toBeDefined()
    expect(document.documentElement.className).toBe(applied)
    expect(document.documentElement.dataset.theme).toBe(applied)
    expect(document.documentElement.style.colorScheme).toBe(applied)
  })
})
