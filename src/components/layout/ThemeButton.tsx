'use client'
import { Check, Moon, Sun, TreePine } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useTranslations } from 'next-intl'
import clsx from 'clsx'
import ClientOnly from '@/components/app/ClientOnly'
import { Button, Dropdown, Label } from '@heroui/react'
import type { Selection } from '@heroui/react'

const themes = [
  { value: 'forest', icon: TreePine },
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
] as const

function ThemeButtonInner() {
  const t = useTranslations()
  const { resolvedTheme, setTheme } = useTheme()
  const CurrentIcon = themes.find((item) => item.value === resolvedTheme)?.icon ?? TreePine

  const handleSelect = (keys: Selection) => {
    const [theme] = keys
    if (theme) setTheme(`${theme}`)
  }

  return (
    <Dropdown>
      <Button aria-label={t('guide-sidebar.change-theme')} variant="ghost" isIconOnly>
        <CurrentIcon size={16} />
      </Button>
      <Dropdown.Popover isNonModal>
        <Dropdown.Menu
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={new Set([resolvedTheme ?? ''])}
          onSelectionChange={handleSelect}
        >
          <Dropdown.Section>
            {themes.map(({ value, icon: Icon }) => (
              <Dropdown.Item id={value} textValue={t(`theme.${value}`)} key={value}>
                <Dropdown.ItemIndicator>
                  {({ isSelected }) => (isSelected ? <Check className="text-accent" /> : null)}
                </Dropdown.ItemIndicator>
                <Icon size={16} />
                <Label className={clsx(resolvedTheme === value && 'text-accent')}>{t(`theme.${value}`)}</Label>
              </Dropdown.Item>
            ))}
          </Dropdown.Section>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  )
}

export default function ThemeButton() {
  return (
    <ClientOnly>
      <ThemeButtonInner />
    </ClientOnly>
  )
}
