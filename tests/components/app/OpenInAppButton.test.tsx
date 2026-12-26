import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import OpenInAppButton from '@/components/app/OpenInAppButton'
import { APP_STORE_URL } from '@/config'
import { IOS_FALLBACK_MS, androidAppIntentUrl } from '@/utils/app-link'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'

function mockUserAgent(ua: string) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
}

describe('OpenInAppButton', () => {
  const assign = vi.fn()

  beforeEach(() => {
    assign.mockReset()
    vi.stubGlobal('location', { ...window.location, assign })
    vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('links into the app on Android', () => {
    mockUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8)')
    render(<OpenInAppButton path="/login">Open</OpenInAppButton>)

    const link = screen.getByRole('link', { name: 'Open' })
    expect(link.getAttribute('href')).toBe(androidAppIntentUrl('/login'))
    fireEvent.click(link)
    expect(assign).not.toHaveBeenCalled()
  })

  it('opens the app scheme on iOS and falls back to the App Store if the page stays visible', () => {
    vi.useFakeTimers()
    mockUserAgent(IPHONE)
    render(<OpenInAppButton path="/decks/shared/src-1">Open</OpenInAppButton>)

    const link = screen.getByRole('link', { name: 'Open' })
    expect(link.getAttribute('href')).toBe('retentio://open/decks/shared/src-1')
    fireEvent.click(link)
    vi.advanceTimersByTime(IOS_FALLBACK_MS)

    expect(assign).toHaveBeenCalledWith(APP_STORE_URL)
  })

  it('skips the App Store fallback when the app took over', () => {
    vi.useFakeTimers()
    mockUserAgent(IPHONE)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    render(<OpenInAppButton path="/login">Open</OpenInAppButton>)

    fireEvent.click(screen.getByRole('link', { name: 'Open' }))
    vi.advanceTimersByTime(IOS_FALLBACK_MS)

    expect(assign).not.toHaveBeenCalled()
  })

  it('waits for a Safari dialog to close before falling back to the App Store', () => {
    vi.useFakeTimers()
    mockUserAgent(IPHONE)
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false)
    render(<OpenInAppButton path="/login">Open</OpenInAppButton>)

    fireEvent.click(screen.getByRole('link', { name: 'Open' }))
    vi.advanceTimersByTime(IOS_FALLBACK_MS * 3)
    expect(assign).not.toHaveBeenCalled()

    hasFocus.mockReturnValue(true)
    vi.advanceTimersByTime(IOS_FALLBACK_MS)
    expect(assign).toHaveBeenCalledWith(APP_STORE_URL)
  })

  it('gives the app time to appear after the Safari prompt is answered', () => {
    vi.useFakeTimers()
    mockUserAgent(IPHONE)
    render(<OpenInAppButton path="/login">Open</OpenInAppButton>)

    fireEvent.click(screen.getByRole('link', { name: 'Open' }))
    vi.advanceTimersByTime(IOS_FALLBACK_MS - 1)
    fireEvent.focus(window)
    vi.advanceTimersByTime(1)
    expect(assign).not.toHaveBeenCalled()

    vi.advanceTimersByTime(IOS_FALLBACK_MS)
    expect(assign).toHaveBeenCalledWith(APP_STORE_URL)
  })

  it('does not go to the App Store after the user taps something else', () => {
    vi.useFakeTimers()
    mockUserAgent(IPHONE)
    render(
      <>
        <OpenInAppButton path="/login">Open</OpenInAppButton>
        <button>Web</button>
      </>,
    )

    fireEvent.click(screen.getByRole('link', { name: 'Open' }))
    fireEvent.click(screen.getByRole('button', { name: 'Web' }))
    vi.advanceTimersByTime(IOS_FALLBACK_MS * 2)

    expect(assign).not.toHaveBeenCalled()
  })

  it('does not go to the App Store when the user comes back from the app', () => {
    vi.useFakeTimers()
    mockUserAgent(IPHONE)
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    render(<OpenInAppButton path="/login">Open</OpenInAppButton>)

    fireEvent.click(screen.getByRole('link', { name: 'Open' }))
    fireEvent(document, new Event('visibilitychange'))
    visibility.mockReturnValue('visible')
    fireEvent(document, new Event('visibilitychange'))
    vi.advanceTimersByTime(IOS_FALLBACK_MS)

    expect(assign).not.toHaveBeenCalled()
  })

  it('cancels the App Store fallback when the button unmounts', () => {
    vi.useFakeTimers()
    mockUserAgent(IPHONE)
    const { unmount } = render(<OpenInAppButton path="/login">Open</OpenInAppButton>)

    fireEvent.click(screen.getByRole('link', { name: 'Open' }))
    unmount()
    vi.advanceTimersByTime(IOS_FALLBACK_MS)

    expect(assign).not.toHaveBeenCalled()
  })

  it('renders nothing on desktop', () => {
    mockUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
    render(<OpenInAppButton path="/login">Open</OpenInAppButton>)

    expect(screen.queryByRole('link')).toBeNull()
  })

  it('renders the fallback instead of the link on desktop', () => {
    mockUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
    render(<OpenInAppButton path="/login" fallback={<p>Web</p>}>Open</OpenInAppButton>)

    expect(screen.getByText('Web')).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('renders nothing during server rendering', () => {
    mockUserAgent('Mozilla/5.0 (Linux; Android 14)')
    expect(renderToString(<OpenInAppButton path="/login">Open</OpenInAppButton>)).toBe('')
  })
})
