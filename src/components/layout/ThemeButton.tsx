'use client'
import { Moon, Sun, TreePine } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useCallback } from 'react'
import ClientOnly from '@/components/app/ClientOnly'
import { Button } from '@heroui/react'

const NEXT_THEME: Record<string, string> = { light: 'dark', dark: 'forest', forest: 'light' }

function ThemeButtonInner() {
  const { resolvedTheme, setTheme } = useTheme()
  const toggleTheme = useCallback(() => {
    setTheme((theme) => NEXT_THEME[theme] ?? 'light')
  }, [setTheme])

  return (
    <Button
      variant="ghost"
      onClick={toggleTheme}
      isIconOnly
    >
      {resolvedTheme === 'light' && <Sun size={16} />}
      {resolvedTheme === 'dark' && <Moon size={16} />}
      {resolvedTheme === 'forest' && <TreePine size={16} />}
    </Button>
  )
}

export default function ThemeButton() {
  return (
    <ClientOnly>
      <ThemeButtonInner />
    </ClientOnly>
  )
}
