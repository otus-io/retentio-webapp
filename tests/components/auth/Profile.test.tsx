import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key.split('.').pop() }))
vi.mock('@/components/auth/ChangeEmailModal', () => ({
  default: ({ isOpen, currentEmail }: { isOpen: boolean, currentEmail: string }) =>
    isOpen ? <div data-testid="change-email">{currentEmail}</div> : null,
}))
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }))
vi.mock('@/components/app/AppAvatar', () => ({ default: ({ children }: { children: string }) => <i>{children}</i> }))
vi.mock('@/components/auth/ProfileActions', () => ({
  default: () => <div data-testid="actions" />,
}))

import Profile from '@/components/auth/Profile'

describe('Profile', () => {
  it('renders account actions', async () => {
    render(await Profile({
      user: { data: { username: 'alice', email: 'a@b.com' }, meta: { msg: 'ok' } } as never,
    }))
    expect(screen.getByTestId('actions')).toBeTruthy()
    fireEvent.click(screen.getByTitle('changeEmail'))
    expect(screen.getByTestId('change-email').textContent).toBe('a@b.com')
    expect(screen.queryByRole('img', { name: 'emailVerified' })).toBeNull()
  })

  it('marks a verified email', async () => {
    render(await Profile({
      user: { data: { username: 'alice', email: 'a@b.com', email_verified: true }, meta: { msg: 'ok' } } as never,
    }))
    expect(screen.getByRole('img', { name: 'emailVerified' })).toBeTruthy()
  })

  it('shows the display name over the username', async () => {
    render(await Profile({
      user: { data: { username: 'alice', email: 'a@b.com', display_name: 'Ally' }, meta: { msg: 'ok' } } as never,
    }))
    expect(screen.getByText('Ally')).toBeTruthy()
    expect(screen.getByText('A')).toBeTruthy()
    expect(screen.getByText('alice')).toBeTruthy()
  })
})
