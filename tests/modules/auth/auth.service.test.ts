import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/api/auth'
import { changeEmailService, deleteAccountService, registerService, resendVerificationService } from '@/modules/auth/auth.service'
import { removeToken } from '@/lib/token'
import { RequestError } from '@/utils/request'

vi.mock('@/api/auth', () => ({
  resendVerification: vi.fn(),
  changeEmail: vi.fn(),
  deleteAccount: vi.fn(),
  register: vi.fn(),
  login: vi.fn(),
}))

vi.mock('@/lib/token', () => ({
  getToken: vi.fn(),
  setToken: vi.fn(),
  removeToken: vi.fn(),
}))

describe('email verification services', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('resendVerificationService wraps the API result', async () => {
    vi.mocked(authApi.resendVerification).mockResolvedValue({ data: { msg: 'sent' }, meta: { msg: 'ok' } })
    const res = await resendVerificationService('a@b.com')
    expect(authApi.resendVerification).toHaveBeenCalledWith('a@b.com')
    expect(res).toMatchObject({ success: true, data: { msg: 'sent' } })
  })

  it('resendVerificationService returns the error message on failure', async () => {
    vi.mocked(authApi.resendVerification).mockRejectedValue(new RequestError('Email is required', 400))
    expect(await resendVerificationService('')).toMatchObject({ success: false, message: 'Email is required' })
  })

  it('changeEmailService wraps the API result', async () => {
    const data = { email: 'new@b.com', username: 'alice', email_verified: false }
    vi.mocked(authApi.changeEmail).mockResolvedValue({ data, meta: { msg: 'ok' } })
    const res = await changeEmailService({ email: 'new@b.com', password: 'secret123' })
    expect(authApi.changeEmail).toHaveBeenCalledWith({ email: 'new@b.com', password: 'secret123' })
    expect(res).toMatchObject({ success: true, data })
  })

  it('changeEmailService returns status and message on failure', async () => {
    vi.mocked(authApi.changeEmail).mockRejectedValue(new RequestError('Email already in use', 409))
    expect(await changeEmailService({ email: 'taken@b.com', password: 'x' }))
      .toMatchObject({ success: false, status: 409, message: 'Email already in use' })
  })
})

describe('deleteAccountService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('deletes the account and clears the token', async () => {
    vi.mocked(authApi.deleteAccount).mockResolvedValue({ data: { msg: 'ok', username: 'alice' }, meta: { msg: 'ok' } })
    const res = await deleteAccountService({ password: 'secret' })
    expect(authApi.deleteAccount).toHaveBeenCalledWith({ password: 'secret' })
    expect(removeToken).toHaveBeenCalled()
    expect(res).toMatchObject({ success: true })
  })

  it.each([404, 500])('clears the token when deletion fails with %i', async (status) => {
    vi.mocked(authApi.deleteAccount).mockRejectedValue(new RequestError('Error deleting account', status))
    expect(await deleteAccountService({ password: 'x' })).toMatchObject({ success: false, status })
    expect(removeToken).toHaveBeenCalled()
  })

  it('keeps the token on a non-HTTP failure', async () => {
    vi.mocked(authApi.deleteAccount).mockRejectedValue(new Error('network'))
    expect(await deleteAccountService({ password: 'x' })).toMatchObject({ success: false })
    expect(removeToken).not.toHaveBeenCalled()
  })

  it('keeps the token when deletion fails', async () => {
    vi.mocked(authApi.deleteAccount).mockRejectedValue(new RequestError('Invalid credentials', 401))
    expect(await deleteAccountService({ password: 'x' }))
      .toMatchObject({ success: false, status: 401, message: 'Invalid credentials' })
    expect(removeToken).not.toHaveBeenCalled()
  })
})

describe('registerService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const params = { email: 'a@b.com', password: 'secret123' }
  const sentUsernames = () => vi.mocked(authApi.register).mock.calls.map(([body]) => body.username)

  it('starts the sign-up with a random username and without logging in', async () => {
    const data = { username: 'userabc', email: 'a@b.com', email_verified: false }
    vi.mocked(authApi.register).mockResolvedValue({ data, meta: { msg: 'ok' } })
    const res = await registerService(params)
    expect(authApi.register).toHaveBeenCalledWith({
      username: expect.stringMatching(/^user[a-z0-9]{10}$/),
      email: 'a@b.com',
      password: 'secret123',
    })
    expect(authApi.login).not.toHaveBeenCalled()
    expect(res).toMatchObject({ success: true, data })
  })

  it('retries with a new username when the random one is taken', async () => {
    const data = { username: 'userabc', email: 'a@b.com', email_verified: false }
    vi.mocked(authApi.register)
      .mockRejectedValueOnce(new RequestError('Username already exists', 409))
      .mockResolvedValueOnce({ data, meta: { msg: 'ok' } })
    expect(await registerService(params)).toMatchObject({ success: true, data })
    const [first, second] = sentUsernames()
    expect(sentUsernames()).toHaveLength(2)
    expect(first).not.toBe(second)
  })

  it('gives up after three taken usernames', async () => {
    vi.mocked(authApi.register).mockRejectedValue(new RequestError('Username already exists', 409))
    expect(await registerService(params))
      .toMatchObject({ success: false, status: 409, message: 'Username already exists' })
    expect(authApi.register).toHaveBeenCalledTimes(3)
  })

  it('does not retry other failures', async () => {
    vi.mocked(authApi.register).mockRejectedValue(new RequestError('Email already exists', 409))
    expect(await registerService(params))
      .toMatchObject({ success: false, status: 409, message: 'Email already exists' })
    expect(authApi.register).toHaveBeenCalledTimes(1)
  })

  it('does not retry a non-request error', async () => {
    vi.mocked(authApi.register).mockRejectedValue(new Error('Username already exists'))
    expect(await registerService(params)).toMatchObject({ success: false, status: null })
    expect(authApi.register).toHaveBeenCalledTimes(1)
  })
})
