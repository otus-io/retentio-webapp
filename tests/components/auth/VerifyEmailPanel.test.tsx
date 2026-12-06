import { describe, expect, it, vi, beforeEach } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { ANDROID_INSTALL_PATH, TESTFLIGHT_JOIN_URL } from '@/config'

const verifyEmailActionMock = vi.fn()
const replaceStateMock = vi.fn()

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('@/modules/auth/auth.action', () => ({
  verifyEmailAction: (...args: unknown[]) => verifyEmailActionMock(...args),
}))

vi.mock('@/components/app/AppButton', () => ({
  default: ({
    children,
    onPress,
    ...rest
  }: {
    children?: ReactNode
    onPress?: () => void
    [key: string]: unknown
  }) => (
    <button type="button" onClick={onPress} {...rest}>{children}</button>
  ),
}))

vi.mock('@/components/app/AppError', () => ({
  default: ({ error }: { error?: string | null }) =>
    error ? <div data-testid="app-error">{error}</div> : null,
}))

vi.mock('@/components/app/AppLink', () => ({
  default: ({ children, href }: { children?: ReactNode, href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock('@heroui/react', () => ({
  buttonVariants: () => 'btn',
  Card: Object.assign(
    ({ children }: { children?: ReactNode }) => <div data-testid="card">{children}</div>,
    {
      Header: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
      Title: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
      Description: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
      Content: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    },
  ),
}))

import VerifyEmailPanel from '@/components/auth/VerifyEmailPanel'

describe('VerifyEmailPanel', () => {
  beforeEach(() => {
    verifyEmailActionMock.mockReset()
    replaceStateMock.mockReset()
    vi.spyOn(window.history, 'replaceState').mockImplementation(replaceStateMock)
  })

  it('shows a localized missing-token error without calling the API', () => {
    render(
      <VerifyEmailPanel
        token=""
        initialStatus="error"
        initialError="verifyEmailMissingToken"
      />,
    )
    expect(screen.getByTestId('app-error').textContent).toBe('verifyEmailMissingToken')
    expect(verifyEmailActionMock).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'verifyEmailRetry' })).toBeNull()
  })

  it('verifies once on pending + token, keeps success in state, and clears the token from the URL', async () => {
    verifyEmailActionMock.mockResolvedValue({ success: true })
    render(
      <VerifyEmailPanel
        token="tok-1"
        initialStatus="pending"
        initialError={null}
      />,
    )
    expect(screen.getByText('verifyEmailPending')).toBeDefined()
    await waitFor(() => {
      expect(verifyEmailActionMock).toHaveBeenCalledWith('tok-1')
      expect(screen.getByText('verifyEmailSuccess')).toBeDefined()
      expect(replaceStateMock).toHaveBeenCalledWith(null, '', '/verify-email')
    })
    // Success is client state only — not driven by a URL marker.
    expect(replaceStateMock.mock.calls.some((call) => String(call[2]).includes('verified='))).toBe(false)
    expect(screen.getByText('verifyEmailOpenAppHint')).toBeDefined()
    expect(screen.getByRole('link', { name: 'verifyEmailGetIos' }).getAttribute('href')).toBe(
      TESTFLIGHT_JOIN_URL,
    )
    expect(screen.getByRole('link', { name: 'verifyEmailGetAndroid' }).getAttribute('href')).toBe(
      ANDROID_INSTALL_PATH,
    )
    expect(screen.getByRole('link', { name: 'verifyEmailGetAndroid' }).getAttribute('target')).toBe('_blank')
  })

  it('offers the app login on Android after verification succeeds', async () => {
    const userAgent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 14)')
    verifyEmailActionMock.mockResolvedValue({ success: true })
    render(<VerifyEmailPanel token="tok-1" initialStatus="pending" initialError={null} />)

    const link = await screen.findByRole('link', { name: 'verifyEmailOpenAppLogin' })
    expect(link.getAttribute('href')).toBe(
      'intent://open/login#Intent;scheme=retentio;package=srs.app.retentio;end',
    )
    // The app option sits at the bottom, below the web login link.
    const webLogin = screen.getByRole('link', { name: 'goLogin' })
    expect(webLogin.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByTestId('verify-email-app-options').contains(link)).toBe(true)
    userAgent.mockRestore()
  })

  it('does not show store links before verification succeeds', () => {
    render(
      <VerifyEmailPanel
        token=""
        initialStatus="error"
        initialError="verifyEmailMissingToken"
      />,
    )
    expect(screen.queryByRole('link', { name: 'verifyEmailGetIos' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'verifyEmailGetAndroid' })).toBeNull()
  })

  it('clears the token from the URL after a successful retry', async () => {
    verifyEmailActionMock
      .mockResolvedValueOnce({ success: false, error: 'temp fail' })
      .mockResolvedValueOnce({ success: true })

    render(
      <VerifyEmailPanel
        token="tok-retry"
        initialStatus="pending"
        initialError={null}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'verifyEmailRetry' })).toBeDefined()
    })
    replaceStateMock.mockClear()
    screen.getByRole('button', { name: 'verifyEmailRetry' }).click()
    await waitFor(() => {
      expect(screen.getByText('verifyEmailSuccess')).toBeDefined()
      expect(replaceStateMock).toHaveBeenCalledWith(null, '', '/verify-email')
    })
  })

  it('shows error and retry when verification fails', async () => {
    verifyEmailActionMock.mockResolvedValue({
      success: false,
      error: 'Invalid or expired verification token',
    })
    render(
      <VerifyEmailPanel
        token="bad"
        initialStatus="pending"
        initialError={null}
      />,
    )
    await waitFor(() => {
      expect(screen.getByTestId('app-error').textContent).toBe(
        'Invalid or expired verification token',
      )
    })
    expect(screen.getByRole('button', { name: 'verifyEmailRetry' })).toBeDefined()
    expect(screen.queryByRole('link', { name: 'verifyEmailGetIos' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'verifyEmailGetAndroid' })).toBeNull()
    expect(replaceStateMock).not.toHaveBeenCalled()
  })

  it('ignores a verification result that arrives after unmount', async () => {
    let resolveVerify!: (value: { success: boolean, error?: string | null }) => void
    verifyEmailActionMock.mockReturnValue(new Promise((resolve) => {
      resolveVerify = resolve
    }))
    const { unmount } = render(
      <VerifyEmailPanel
        token="tok-cancel"
        initialStatus="pending"
        initialError={null}
      />,
    )
    await waitFor(() => {
      expect(verifyEmailActionMock).toHaveBeenCalledWith('tok-cancel')
    })

    unmount()
    await act(async () => {
      resolveVerify({ success: true })
    })
    expect(replaceStateMock).not.toHaveBeenCalled()
  })

  it('uses the fallback message when verification returns no error', async () => {
    verifyEmailActionMock.mockResolvedValue({ success: false, error: null })
    render(
      <VerifyEmailPanel
        token="tok-empty"
        initialStatus="pending"
        initialError={null}
      />,
    )
    await waitFor(() => {
      expect(screen.getByTestId('app-error').textContent).toBe('verifyEmailFailed')
    })
    expect(screen.getByRole('button', { name: 'verifyEmailRetry' })).toBeDefined()
  })

  it('shows a retry failure and falls back when that error is empty', async () => {
    verifyEmailActionMock
      .mockResolvedValueOnce({ success: false, error: 'temp fail' })
      .mockResolvedValueOnce({ success: false, error: 'still bad' })
      .mockResolvedValueOnce({ success: false, error: null })

    render(
      <VerifyEmailPanel
        token="tok-retry-fail"
        initialStatus="pending"
        initialError={null}
      />,
    )
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'verifyEmailRetry' })).toBeDefined()
    })

    screen.getByRole('button', { name: 'verifyEmailRetry' }).click()
    await waitFor(() => {
      expect(screen.getByTestId('app-error').textContent).toBe('still bad')
    })

    screen.getByRole('button', { name: 'verifyEmailRetry' }).click()
    await waitFor(() => {
      expect(screen.getByTestId('app-error').textContent).toBe('verifyEmailFailed')
    })
    expect(verifyEmailActionMock).toHaveBeenCalledTimes(3)
    expect(screen.queryByText('verifyEmailSuccess')).toBeNull()
  })

  it('hides retry once a conflict has spent the link', async () => {
    verifyEmailActionMock.mockResolvedValue({ success: false, error: 'verifyEmailUsernameTaken', linkUsed: true })
    render(
      <VerifyEmailPanel
        token="tok-conflict"
        initialStatus="pending"
        initialError={null}
      />,
    )
    await waitFor(() => {
      expect(screen.getByTestId('app-error').textContent).toBe('verifyEmailUsernameTaken')
    })
    expect(screen.queryByRole('button', { name: 'verifyEmailRetry' })).toBeNull()
  })

  it('hides retry when a retry hits a conflict', async () => {
    verifyEmailActionMock
      .mockResolvedValueOnce({ success: false, error: 'temp fail' })
      .mockResolvedValueOnce({ success: false, error: 'verifyEmailAccountExists', linkUsed: true })
    render(
      <VerifyEmailPanel
        token="tok-retry-conflict"
        initialStatus="pending"
        initialError={null}
      />,
    )
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'verifyEmailRetry' })).toBeDefined()
    })
    screen.getByRole('button', { name: 'verifyEmailRetry' }).click()
    await waitFor(() => {
      expect(screen.getByTestId('app-error').textContent).toBe('verifyEmailAccountExists')
    })
    expect(screen.queryByRole('button', { name: 'verifyEmailRetry' })).toBeNull()
  })
})
