import { describe, expect, it, vi } from 'vitest'

const { verifyPage, verifyMetadata } = vi.hoisted(() => ({
  verifyPage: vi.fn(async (_props: unknown) => 'verify-email page'),
  verifyMetadata: vi.fn(async () => ({ title: 'verify' })),
}))

vi.mock('@/app/(default)/(public)/verify-email/page', () => ({
  default: verifyPage,
  generateMetadata: verifyMetadata,
}))

import Page, { generateMetadata } from '@/app/(default)/(public)/app/verify-email/page'

describe('app verify-email page', () => {
  it('renders the verify-email page with the same props', async () => {
    const props = { params: Promise.resolve({}), searchParams: Promise.resolve({ token: 't' }) }
    expect(await Page(props)).toBe('verify-email page')
    expect(verifyPage).toHaveBeenCalledWith(props)
  })

  it('reuses the verify-email metadata', async () => {
    expect(await generateMetadata()).toEqual({ title: 'verify' })
  })
})
