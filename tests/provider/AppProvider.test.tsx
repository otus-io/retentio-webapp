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

  it('defaults to the Forest theme', () => {
    renderWithSavedTheme(null)
    expect(screen.getByText('content')).toBeDefined()
    expect(document.documentElement.classList.contains('forest')).toBe(true)
    expect(document.documentElement.dataset.theme).toBe('forest')
  })

  it('keeps a theme the user already chose', () => {
    renderWithSavedTheme('light')
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(document.documentElement.classList.contains('forest')).toBe(false)
  })
})
