'use client'
import type { ButtonVariants } from '@heroui/react'
import type { ReactNode } from 'react'
import { buttonVariants } from '@heroui/react'
import { useEffect, useRef } from 'react'
import { APP_STORE_URL } from '@/config'
import { useMobilePlatform } from '@/hooks/useMobilePlatform'
import { IOS_FALLBACK_MS, androidAppIntentUrl, appSchemeUrl } from '@/utils/app-link'

/** Renders only on Android and iOS browsers; elsewhere (and on the server) renders `fallback`. */
export default function OpenInAppButton({
  path,
  children,
  fallback = null,
  ...variants
}: { path: string, children: ReactNode, fallback?: ReactNode } & ButtonVariants) {
  const platform = useMobilePlatform()
  const fallbackTimer = useRef<number | undefined>(undefined)
  // Leaving the page (e.g. client-side navigation) cancels a pending App Store fallback.
  useEffect(() => () => window.clearTimeout(fallbackTimer.current), [])

  /**
   * iOS has no store fallback for custom schemes: if nothing opened, send the user to the App Store. Safari's
   * "Open in Rete?" prompt leaves the page visible but takes its focus, so an unfocused page means the app is there.
   */
  function fallBackToAppStore() {
    window.clearTimeout(fallbackTimer.current)
    fallbackTimer.current = window.setTimeout(() => {
      if (document.visibilityState === 'visible' && document.hasFocus()) window.location.assign(APP_STORE_URL)
    }, IOS_FALLBACK_MS)
  }

  if (!platform) return fallback
  const isIos = platform === 'ios'
  return (
    <a
      href={isIos ? appSchemeUrl(path) : androidAppIntentUrl(path)}
      onClick={isIos ? fallBackToAppStore : undefined}
      className={buttonVariants(variants)}
    >
      {children}
    </a>
  )
}
