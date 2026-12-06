import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import OpenInAppButton from '@/components/app/OpenInAppButton'
import { androidAppIntentUrl } from '@/utils/app-link'

function mockUserAgent(ua: string) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
}

describe('OpenInAppButton', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('builds a Chrome intent that falls back to the Play Store', () => {
    expect(androidAppIntentUrl('/decks/shared/src-1')).toBe(
      'intent://open/decks/shared/src-1#Intent;scheme=retentio;package=srs.app.retentio;end',
    )
  })

  it('rejects an unencoded # that would break the intent', () => {
    expect(() => androidAppIntentUrl('/decks/shared/a#b')).toThrow("unencoded '#'")
  })

  it('links into the app on Android', () => {
    mockUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8)')
    render(<OpenInAppButton path="/login">Open</OpenInAppButton>)

    expect(screen.getByRole('link', { name: 'Open' }).getAttribute('href')).toBe(
      androidAppIntentUrl('/login'),
    )
  })

  it('renders nothing on other platforms', () => {
    mockUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')
    render(<OpenInAppButton path="/login">Open</OpenInAppButton>)

    expect(screen.queryByRole('link')).toBeNull()
  })

  it('renders nothing during server rendering', () => {
    mockUserAgent('Mozilla/5.0 (Linux; Android 14)')
    expect(renderToString(<OpenInAppButton path="/login">Open</OpenInAppButton>)).toBe('')
  })
})
