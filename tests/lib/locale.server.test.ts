import { beforeEach, describe, expect, it, vi } from 'vitest'

const cookieGet = vi.fn()

vi.mock('next/headers', () => ({ cookies: async () => ({ get: cookieGet }) }))

import { getChosenLocale, getLocale } from '@/lib/locale.server'

describe('locale cookie', () => {
  beforeEach(() => {
    cookieGet.mockReset()
  })

  it.each([
    ['ja', 'ja', 'ja'],
    ['zh-CN', 'zh', 'zh'],
    ['en', 'en', 'en'],
    ['fr', undefined, 'en'],
    [undefined, undefined, 'en'],
  ])('cookie %s is chosen locale %s, shown as %s', async (value, chosen, shown) => {
    cookieGet.mockReturnValue(value && { value })
    expect(await getChosenLocale()).toBe(chosen)
    expect(await getLocale()).toBe(shown)
  })
})
