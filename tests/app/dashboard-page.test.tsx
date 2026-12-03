import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const getProfileService = vi.hoisted(() => vi.fn())

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string, values?: { name: string }) => (values ? `${key}:${values.name}` : key),
}))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('@heroui/react', async () => (await import('../helpers/heroui')).herouiMock())
vi.mock('@/modules/auth/auth.service', () => ({ getProfileService }))

import Dashboard from '@/components/retentio/Dashboard'
import { generateMetadata } from '@/app/(default)/dashboard/page'

const user = (display_name?: string) =>
  ({ success: true, data: { username: 'user8k2m', email: 'a@b.com', display_name }, meta: { msg: 'ok' } }) as never

describe('dashboard greeting', () => {
  it('greets by display name, or username without one', async () => {
    const { unmount } = render(await Dashboard({ user: user('Ally') }))
    expect(screen.getByText('welcome:Ally')).toBeTruthy()
    unmount()

    render(await Dashboard({ user: user() }))
    expect(screen.getByText('welcome:user8k2m')).toBeTruthy()
  })

  it('uses the display name in the page description', async () => {
    getProfileService.mockResolvedValue(user('Ally'))
    expect((await generateMetadata()).description).toBe('dashboard.welcome:Ally')

    getProfileService.mockResolvedValue(null)
    expect((await generateMetadata()).description).toBe('dashboard.welcome:')
  })
})
