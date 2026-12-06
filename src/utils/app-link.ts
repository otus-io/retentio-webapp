import { ANDROID_PACKAGE } from '@/config'

/**
 * The app's custom-scheme URL for `path` (`retentio://open/...`). `path` must be URL-encoded;
 * `#` would break the Android intent fragment.
 */
export function appSchemeUrl(path: string) {
  if (path.includes('#')) throw new Error(`appSchemeUrl: unencoded '#' in ${path}`)
  return `retentio://open${path}`
}

/** Chrome intent: opens the app at `path`, or its Play Store page when not installed. */
export function androidAppIntentUrl(path: string) {
  const [, rest] = appSchemeUrl(path).split('://')
  return `intent://${rest}#Intent;scheme=retentio;package=${ANDROID_PACKAGE};end`
}

/** How long iOS gets to switch to the app before we assume it is not installed. */
export const IOS_FALLBACK_MS = 1500

export type MobilePlatform = 'android' | 'ios'

/** Detects the mobile OS from a user agent; iPadOS reports as a Mac with touch. */
export function mobilePlatform(userAgent: string, maxTouchPoints = 0): MobilePlatform | null {
  if (/android/i.test(userAgent)) return 'android'
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios'
  if (/macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios'
  return null
}
