'use server'
import type { Locale } from 'next-intl'
import { cookies } from 'next/headers'
import { LOCALE_COOKIE_NAME, normalizeLocale } from '@/lib/locale'

/** The language chosen in this browser, or undefined if none was. */
export async function getChosenLocale(): Promise<Locale | undefined> {
  const store = await cookies()
  return normalizeLocale(store.get(LOCALE_COOKIE_NAME)?.value)
}

export async function getLocale(): Promise<Locale> {
  return (await getChosenLocale()) ?? 'en'
}
