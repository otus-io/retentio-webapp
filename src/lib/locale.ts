import type { Locale } from 'next-intl'

export const locales = [
  {
    name: 'English',
    value: 'en',
  },
  {
    name: '中文',
    value: 'zh',
  },
  {
    name: '日本語',
    value: 'ja',
  },
] satisfies { name: string; value: Locale }[]


export const DEFAULT_LOCALE: Locale = 'en'

/** Query parameter that shows any page in a language, so that the address can be shared. */
export const LOCALE_PARAM = 'lang'

export const LOCALE_COOKIE_NAME = 'locale'

export const LOCALE_COOKIE_OPTIONS = { maxAge: 31536000, path: '/' }

export function normalizeLocale(value: string | null | undefined): Locale | undefined {
  if (value === 'zh-CN') return 'zh'
  return locales.find((locale) => locale.value === value)?.value
}
