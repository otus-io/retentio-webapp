import { beforeEach, describe, expect, it, vi } from 'vitest'

const requestMock = vi.fn()

vi.mock('@/utils/request', () => ({
  request: (...args: unknown[]) => requestMock(...args),
}))

const chosenLocale = vi.fn()

vi.mock('@/lib/locale.server', () => ({ getChosenLocale: () => chosenLocale() }))

import {
  changeEmail,
  deleteAccount,
  forgotPassword,
  getProfile,
  login,
  logout,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
} from '@/api/auth'

describe('auth API clients', () => {
  beforeEach(() => {
    requestMock.mockReset()
    chosenLocale.mockResolvedValue('ja')
    requestMock.mockResolvedValue({ data: { msg: 'ok' }, meta: null })
  })

  it('forgotPassword posts email to /auth/forgot-password', async () => {
    await forgotPassword({ email: 'a@b.com' })
    expect(requestMock).toHaveBeenCalledWith('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'a@b.com', language: 'ja' }),
    })
  })

  it('leaves the language out when none was chosen, so the account language is used', async () => {
    chosenLocale.mockResolvedValue(undefined)
    await register({ username: 'ada', password: 'secret', email: 'a@b.com' })
    await forgotPassword({ email: 'a@b.com' })
    await resendVerification('a@b.com')
    await changeEmail({ email: 'new@b.com', password: 'secret123' })
    expect(requestMock).toHaveBeenCalledTimes(4)
    for (const [, options] of requestMock.mock.calls) {
      expect(JSON.parse(options.body)).not.toHaveProperty('language')
    }
  })

  it('resetPassword maps password to new_password', async () => {
    await resetPassword({
      token: 'tok',
      password: 'secret123',
      confirmPassword: 'secret123',
    })
    expect(requestMock).toHaveBeenCalledWith('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: 'tok', new_password: 'secret123' }),
    })
  })

  it('verifyEmail posts token to /auth/verify-email', async () => {
    await verifyEmail({ token: 'verify-tok' })
    expect(requestMock).toHaveBeenCalledWith('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: 'verify-tok' }),
    })
  })

  it('login posts username and password to /auth/login', async () => {
    await login({ username: 'ada', password: 'secret' })
    expect(requestMock).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'ada', password: 'secret' }),
    })
  })

  it('register posts username, password, and email to /auth/register', async () => {
    await register({ username: 'ada', password: 'secret', email: 'a@b.com' })
    expect(requestMock).toHaveBeenCalledWith('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username: 'ada', password: 'secret', email: 'a@b.com', language: 'ja' }),
    })
  })

  it('getProfile requests /api/profile', async () => {
    await getProfile()
    expect(requestMock).toHaveBeenCalledWith('/api/profile')
  })

  it('logout posts to /auth/logout', async () => {
    await logout()
    expect(requestMock).toHaveBeenCalledWith('/auth/logout', { method: 'POST' })
  })

  it('resendVerification posts email to /auth/resend-verification', async () => {
    await resendVerification('a@b.com')
    expect(requestMock).toHaveBeenCalledWith('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email: 'a@b.com', language: 'ja' }),
    })
  })

  it('changeEmail patches /api/profile/email with email and password', async () => {
    await changeEmail({ email: 'new@b.com', password: 'secret123' })
    expect(requestMock).toHaveBeenCalledWith('/api/profile/email', {
      method: 'PATCH',
      body: JSON.stringify({ email: 'new@b.com', password: 'secret123', language: 'ja' }),
    })
  })

  it('deleteAccount sends the password with DELETE /api/profile', async () => {
    await deleteAccount({ password: 'secret123' })
    expect(requestMock).toHaveBeenCalledWith('/api/profile', {
      method: 'DELETE',
      body: JSON.stringify({ password: 'secret123' }),
    })
  })
})
