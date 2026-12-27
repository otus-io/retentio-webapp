'use server'
import { cookies } from 'next/headers'

const localeNames = ['en', 'zh', 'ja'] as const

export type Locale = (typeof localeNames)[number]

function normalizeLocale(value: string | undefined): Locale | undefined {
  if (value === 'zh-CN') return 'zh'
  return localeNames.includes(value as Locale) ? (value as Locale) : undefined
}

/** The language chosen in this browser, or undefined if none was. */
export async function getChosenLocale(): Promise<Locale | undefined> {
  const store = await cookies()
  return normalizeLocale(store.get('locale')?.value)
}

export async function getLocale(): Promise<Locale> {
  return (await getChosenLocale()) ?? 'en'
}
