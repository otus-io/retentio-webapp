'use client'
import type { ButtonVariants } from '@heroui/react'
import type { ReactNode } from 'react'
import { buttonVariants } from '@heroui/react'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { TESTFLIGHT_JOIN_URL } from '@/config'
import { IOS_FALLBACK_MS, androidAppIntentUrl, appSchemeUrl, mobilePlatform } from '@/utils/app-link'

const subscribe = () => () => {}
const platformClient = () => mobilePlatform(navigator.userAgent, navigator.maxTouchPoints)
const platformServer = () => null

/** Renders only on Android and iOS browsers. */
export default function OpenInAppButton({
  path,
  children,
  ...variants
}: { path: string, children: ReactNode } & ButtonVariants) {
  const platform = useSyncExternalStore(subscribe, platformClient, platformServer)
  const fallbackTimer = useRef<number | undefined>(undefined)
  // Leaving the page (e.g. client-side navigation) cancels a pending TestFlight fallback.
  useEffect(() => () => window.clearTimeout(fallbackTimer.current), [])

  /** iOS has no store fallback for custom schemes: if the page is still visible, send the user to TestFlight. */
  function fallBackToTestFlight() {
    window.clearTimeout(fallbackTimer.current)
    fallbackTimer.current = window.setTimeout(() => {
      if (document.visibilityState === 'visible') window.location.assign(TESTFLIGHT_JOIN_URL)
    }, IOS_FALLBACK_MS)
  }

  if (!platform) return null
  const isIos = platform === 'ios'
  return (
    <a
      href={isIos ? appSchemeUrl(path) : androidAppIntentUrl(path)}
      onClick={isIos ? fallBackToTestFlight : undefined}
      className={buttonVariants(variants)}
    >
      {children}
    </a>
  )
}
