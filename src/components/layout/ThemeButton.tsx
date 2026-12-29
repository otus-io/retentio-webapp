'use client'
import { Moon, TreePine } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useTranslations } from 'next-intl'
import ClientOnly from '@/components/app/ClientOnly'
import { Button } from '@heroui/react'

function ThemeButtonInner() {
  const t = useTranslations()
  const { resolvedTheme, setTheme } = useTheme()
  const isLight = resolvedTheme === 'light'
  const Icon = isLight ? TreePine : Moon

  return (
    <Button
      aria-label={`${t('guide-sidebar.change-theme')} (${t(isLight ? 'theme.light' : 'theme.dark')})`}
      variant="ghost"
      isIconOnly
      onPress={() => setTheme(isLight ? 'dark' : 'light')}
    >
      <Icon size={16} />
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
