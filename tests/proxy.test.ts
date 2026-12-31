import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'
import {
  FORGOT_PASSWORD_PATH,
  JWT_COOKIE_NAME,
  LOGIN_PATH,
  REGISTER_PATH,
  RESET_PASSWORD_PATH,
  VERIFY_EMAIL_PATH,
} from '@/config'

const cookieDeleteMock = vi.fn()
const cookieSetMock = vi.fn()
const nextMock = vi.fn(() => ({ type: 'next' as const, cookies: { delete: cookieDeleteMock, set: cookieSetMock } }))
const profileRequestMock = vi.fn()
const redirectMock = vi.fn((url: URL) => ({ type: 'redirect' as const, url: url.toString() }))

vi.mock('next/server', () => ({
  NextResponse: {
    next: (...args: unknown[]) => nextMock(...args),
    redirect: (...args: unknown[]) => redirectMock(...(args as [URL])),
  },
}))

vi.mock('@/lib/logger', () => ({
  logger: {
    info: vi.fn(),
    fatal: vi.fn(),
  },
}))

vi.mock('@/utils/request', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createRequest: (getToken: () => Promise<string | null>) =>
    async (endpoint: string, options?: RequestInit) => profileRequestMock(endpoint, await getToken(), options),
}))

import { proxy } from '@/proxy'
import { RequestError } from '@/utils/request'

function makeRequest(pathname: string, token?: string, headers: Record<string, string> = {}): NextRequest {
  return {
    nextUrl: { pathname },
    headers: new Headers(headers),
    url: `https://web.retentio.app${pathname}`,
    cookies: {
      get: (name: string) =>
        token && name === JWT_COOKIE_NAME ? { name, value: token } : undefined,
    },
  } as unknown as NextRequest
}

describe('proxy auth guest paths', () => {
  beforeEach(() => {
    nextMock.mockClear()
    redirectMock.mockClear()
    cookieDeleteMock.mockClear()
    cookieSetMock.mockClear()
    profileRequestMock.mockReset()
    profileRequestMock.mockResolvedValue({ data: {} })
  })

  it('allows authenticated users through /reset-password and /verify-email', async () => {
    await proxy(makeRequest(RESET_PASSWORD_PATH, 'jwt'))
    expect(nextMock).toHaveBeenCalledOnce()
    expect(redirectMock).not.toHaveBeenCalled()

    nextMock.mockClear()
    await proxy(makeRequest(VERIFY_EMAIL_PATH, 'jwt'))
    expect(nextMock).toHaveBeenCalledOnce()
    expect(redirectMock).not.toHaveBeenCalled()
  })

  it('re-issues the token cookie with httpOnly and SameSite flags', async () => {
    await proxy(makeRequest('/library', 'legacy-jwt'))
    expect(cookieSetMock).toHaveBeenCalledWith(JWT_COOKIE_NAME, 'legacy-jwt', {
      path: '/',
      secure: false,
      sameSite: 'lax',
      httpOnly: true,
    })
  })

  it('does not re-issue the token cookie on Server Action requests', async () => {
    await proxy(makeRequest('/decks/d1/facts', 'jwt', { 'next-action': 'abc123' }))
    expect(nextMock).toHaveBeenCalledOnce()
    expect(cookieSetMock).not.toHaveBeenCalled()
  })

  it('redirects authenticated users away from login/register/forgot-password', async () => {
    for (const path of [LOGIN_PATH, REGISTER_PATH, FORGOT_PASSWORD_PATH]) {
      redirectMock.mockClear()
      nextMock.mockClear()
      await proxy(makeRequest(path, 'jwt'))
      expect(redirectMock).toHaveBeenCalledOnce()
      expect(String(redirectMock.mock.calls[0]![0])).toBe('https://web.retentio.app/')
      expect(nextMock).not.toHaveBeenCalled()
    }
  })

  it('allows anonymous users through email-link auth pages', async () => {
    for (const path of [RESET_PASSWORD_PATH, VERIFY_EMAIL_PATH, FORGOT_PASSWORD_PATH]) {
      nextMock.mockClear()
      redirectMock.mockClear()
      await proxy(makeRequest(path))
      expect(nextMock).toHaveBeenCalledOnce()
      expect(redirectMock).not.toHaveBeenCalled()
    }
  })

  it('redirects anonymous users from protected paths to login', async () => {
    await proxy(makeRequest('/dashboard'))
    expect(redirectMock).toHaveBeenCalledOnce()
    const url = String(redirectMock.mock.calls[0]![0])
    expect(url).toContain(LOGIN_PATH)
    expect(url).toContain('redirect=%2Fdashboard')
  })

  it('validates the token against the profile endpoint', async () => {
    await proxy(makeRequest(LOGIN_PATH, 'jwt'))
    expect(profileRequestMock).toHaveBeenCalledWith('/api/profile', 'jwt', { signal: expect.any(AbortSignal) })
  })

  it('clears a rejected token and lets the user reach login', async () => {
    profileRequestMock.mockRejectedValue(new RequestError('Invalid or expired token', 401))
    await proxy(makeRequest(LOGIN_PATH, 'stale'))
    expect(nextMock).toHaveBeenCalledOnce()
    expect(cookieDeleteMock).toHaveBeenCalledWith(JWT_COOKIE_NAME)
    expect(redirectMock).not.toHaveBeenCalled()
  })

  it('keeps the token when the profile check fails for another reason', async () => {
    for (const err of [new RequestError('boom', 500), new Error('network'), new DOMException('slow', 'TimeoutError')]) {
      redirectMock.mockClear()
      profileRequestMock.mockRejectedValue(err)
      await proxy(makeRequest(LOGIN_PATH, 'jwt'))
      expect(redirectMock).toHaveBeenCalledOnce()
      expect(cookieDeleteMock).not.toHaveBeenCalled()
    }
  })
})

describe('proxy language links', () => {
  const requestCookies = vi.fn()
  const open = (search: string, method = 'GET', pathname = '/guide', token?: string) => {
    const request = makeRequest(pathname, token)
    Object.assign(request, { method, nextUrl: { pathname, searchParams: new URLSearchParams(search) } })
    Object.assign(request.cookies, { set: requestCookies })
    return proxy(request)
  }

  beforeEach(() => {
    nextMock.mockClear()
    redirectMock.mockClear()
    cookieSetMock.mockClear()
    requestCookies.mockClear()
  })

  it.each([['lang=ja', 'ja'], ['lang=zh-CN', 'zh'], ['lang=en', 'en']])('shows and keeps %s', async (search, locale) => {
    await open(search)
    expect(requestCookies).toHaveBeenCalledWith('locale', locale)
    expect(nextMock).toHaveBeenCalledWith({ request: { headers: expect.any(Headers) } })
    expect(cookieSetMock).toHaveBeenCalledWith('locale', locale, { maxAge: 31536000, path: '/' })
  })

  it('keeps the language through a redirect to the login page', async () => {
    const set = vi.fn()
    redirectMock.mockReturnValueOnce({ type: 'redirect', url: '', cookies: { set } } as never)
    await open('lang=ja', 'GET', '/profile')
    expect(set).toHaveBeenCalledWith('locale', 'ja', expect.anything())
  })

  it.each([['', 'GET'], ['lang=fr', 'GET'], ['lang=ja', 'POST']])('ignores "%s" on %s', async (search, method) => {
    await open(search, method)
    expect(requestCookies).not.toHaveBeenCalled()
    expect(cookieSetMock).not.toHaveBeenCalled()
  })
})

