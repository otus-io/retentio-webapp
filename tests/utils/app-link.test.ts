import { describe, expect, it } from 'vitest'
import { androidAppIntentUrl, appSchemeUrl, mobilePlatform } from '@/utils/app-link'

describe('app-link', () => {
  it('builds the custom-scheme URL and rejects an unencoded #', () => {
    expect(appSchemeUrl('/decks/shared/src-1')).toBe('retentio://open/decks/shared/src-1')
    expect(() => appSchemeUrl('/decks/shared/a#b')).toThrow("unencoded '#'")
  })

  it('wraps the custom scheme in a Chrome intent with a Play Store fallback', () => {
    expect(androidAppIntentUrl('/login')).toBe(
      'intent://open/login#Intent;scheme=retentio;package=srs.app.retentio;end',
    )
  })

  it.each([
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8)', 0, 'android'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5, 'ios'],
    ['Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 5, 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, null],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0, null],
  ] as const)('detects %s (touch points %d) as %s', (ua, touch, expected) => {
    expect(mobilePlatform(ua, touch)).toBe(expected)
  })

  it('defaults to no touch points', () => {
    expect(mobilePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBeNull()
  })
})
