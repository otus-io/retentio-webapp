import { useSyncExternalStore } from 'react'
import { mobilePlatform } from '@/utils/app-link'

const subscribe = () => () => {}
const platformClient = () => mobilePlatform(navigator.userAgent, navigator.maxTouchPoints)
const platformServer = () => null

/** The visitor's mobile OS; null on desktop and during server rendering. */
export function useMobilePlatform() {
  return useSyncExternalStore(subscribe, platformClient, platformServer)
}
