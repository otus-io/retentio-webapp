'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { LOCALE_COOKIE_NAME, LOCALE_COOKIE_OPTIONS } from '@/lib/locale'

export async function setLocaleAction(locale: string) {
  // 注意：Next.js 15 开始 cookies() 是异步的，和你之前代码保持一致
  const cookieStore = await cookies()

  // 设置 Cookie
  cookieStore.set(LOCALE_COOKIE_NAME, locale, LOCALE_COOKIE_OPTIONS)

  // 刷新当前路径，让 next-intl 重新执行 getRequestConfig
  revalidatePath('/', 'layout')
}
