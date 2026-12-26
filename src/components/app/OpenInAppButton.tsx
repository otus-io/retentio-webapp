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
  const refocused = useRef(false)
  // Leaving the page (the app opened, or client-side navigation) cancels a pending App Store fallback.
  useEffect(() => {
    const cancel = () => window.clearTimeout(fallbackTimer.current)
    const cancelIfHidden = () => {
      if (document.visibilityState === 'hidden') cancel()
    }
    const onFocus = () => {
      refocused.current = true
    }
    document.addEventListener('visibilitychange', cancelIfHidden)
    window.addEventListener('focus', onFocus)
    // Any other tap (e.g. importing on the web) cancels it too; capturing runs before this link's own onClick.
    document.addEventListener('click', cancel, true)
    return () => {
      document.removeEventListener('visibilitychange', cancelIfHidden)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('click', cancel, true)
      cancel()
    }
  }, [])

  /**
   * iOS has no store fallback for custom schemes: if the page is still visible, send the user to the App Store.
   * Safari's "Open in Rete?" prompt leaves the page visible but takes its focus, so wait until it is answered,
   * then once more: after "Open", the page can have the focus for a moment before the app covers it.
   */
  function fallBackToAppStore() {
    window.clearTimeout(fallbackTimer.current)
    refocused.current = false
    fallbackTimer.current = window.setTimeout(() => {
      if (document.visibilityState !== 'visible') return
      if (document.hasFocus() && !refocused.current) window.location.assign(APP_STORE_URL)
      else fallBackToAppStore()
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
