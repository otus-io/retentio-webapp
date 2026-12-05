'use client'
import type { ButtonVariants } from '@heroui/react'
import type { ReactNode } from 'react'
import { buttonVariants } from '@heroui/react'
import { useSyncExternalStore } from 'react'
import { androidAppIntentUrl } from '@/utils/app-link'

const subscribe = () => () => {}
const isAndroidClient = () => /android/i.test(navigator.userAgent)
const isAndroidServer = () => false

/** Renders only on Android browsers. */
export default function OpenInAppButton({
  path,
  children,
  ...variants
}: { path: string, children: ReactNode } & ButtonVariants) {
  const isAndroid = useSyncExternalStore(subscribe, isAndroidClient, isAndroidServer)
  if (!isAndroid) return null
  return (
    <a href={androidAppIntentUrl(path)} className={buttonVariants(variants)}>
      {children}
    </a>
  )
}
