import { ANDROID_PACKAGE } from '@/config'

/**
 * Chrome intent: opens the app at `path` via its `retentio://open` filter, or its Play Store
 * page when not installed. `path` must be URL-encoded; `#` would break the intent fragment.
 */
export function androidAppIntentUrl(path: string) {
  if (path.includes('#')) throw new Error(`androidAppIntentUrl: unencoded '#' in ${path}`)
  return `intent://open${path}#Intent;scheme=retentio;package=${ANDROID_PACKAGE};end`
}
