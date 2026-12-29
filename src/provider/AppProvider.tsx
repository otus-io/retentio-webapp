'use client'
import { ToastProvider } from '@heroui/react'
import { ThemeProvider } from '@/provider/ThemeProvider'
import { BreakpointProvider } from '@/context/BreakpointContext'

interface AppProviderProps {
  children: React.ReactNode
}

export function AppProvider({ children }: AppProviderProps) {
  return (
    <ThemeProvider
      attribute={['class', 'data-theme']}
      themes={['light', 'dark']}
      // Forest Dark was saved as `forest` when it was the only Forest theme.
      value={{ light: 'light', dark: 'dark', forest: 'dark' }}
      defaultTheme="dark"
    >
      <BreakpointProvider>
        <ToastProvider placement="top" />
        {children}
      </BreakpointProvider>
    </ThemeProvider>
  )
}
