import { ANDROID_PACKAGE, SITE_URL } from '@/config'

/** Chrome intent: opens the app at `path`, or its Play Store page when not installed. */
export function androidAppIntentUrl(path: string) {
  const host = new URL(SITE_URL).host
  return `intent://${host}${path}#Intent;scheme=https;package=${ANDROID_PACKAGE};end`
}
