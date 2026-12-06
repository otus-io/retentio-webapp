import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/components/app/AppAvatar', () => ({
  default: ({ children }: { children: ReactNode }) => <i data-testid="avatar">{children}</i>,
}))
vi.mock('@/components/auth/LogoutModal', () => ({ default: () => null }))

import UserButton from '@/components/auth/UserButton'

const user = (display_name?: string) =>
  ({ data: { username: 'user8k2m', email: 'a@b.com', display_name }, meta: { msg: 'ok' } }) as never

describe('UserButton', () => {
  it('shows the initial of the display name, or the username without one', () => {
    const { unmount } = render(<UserButton user={user('Ally')} />)
    expect(screen.getByTestId('avatar').textContent).toBe('A')
    unmount()

    render(<UserButton user={user()} />)
    expect(screen.getByTestId('avatar').textContent).toBe('U')
  })

  it('opens statistics from the profile menu', () => {
    render(<UserButton user={user()} />)
    fireEvent.click(screen.getByText('statistics.title'))
    expect(push).toHaveBeenCalledWith('/statistics')
  })
})
