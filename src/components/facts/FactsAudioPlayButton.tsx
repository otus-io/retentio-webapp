'use client'

import { getMedia, resolveImportedMediaVersion } from '@/api/media'
import { getAutoElement, isAutoElement, SILENT_WAV } from '@/lib/audio-autoplay'
import { createBlobCache } from '@/lib/idb-cache'
import { Loader2, Pause, Play } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'

const mediaCache = createBlobCache('retentio-media-blobs', 'media-blobs')

type StopFn = () => void

let sharedStop: StopFn | null = null
/** Plays started by any button, so that a waiting autoplay knows when it is outdated. */
let playCount = 0

export interface FactsAudioPlayButtonProps {
  mediaId: string
  className?: string
  deckId?: string
  factId?: string
  /** Imported deck: resolve snapshot `?v=` before download */
  imported?: boolean
  /** Plays the clip each time it turns on, and stops it when it turns off */
  autoPlay?: boolean
  /** Follows an autoplayed clip that played to its end or cannot play */
  onAutoPlayDone?: () => void
}

function cacheKey(mediaId: string, version?: number) {
  return version && version > 0 ? `${mediaId}:v${version}` : mediaId
}

export default function FactsAudioPlayButton({
  mediaId,
  className,
  deckId,
  factId,
  imported = false,
  autoPlay = false,
  onAutoPlayDone,
}: FactsAudioPlayButtonProps) {
  const t = useTranslations()
  const [loading, setLoading] = useState(false)
  const [playing, setPlaying] = useState(false)
  /** Element in use, until stopped */
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const ownAudioRef = useRef<HTMLAudioElement | null>(null)
  /** Bumped by every play and stop; a play that is no longer the latest gives up */
  const runRef = useRef(0)
  const urlRef = useRef<string | null>(null)
  const urlMediaIdRef = useRef<string | null>(null)
  const isSharedRef = useRef(false)
  const mountedRef = useRef(true)

  const stop = useCallback(() => {
    runRef.current += 1
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      audio.currentTime = 0
      audioRef.current = null
    }
    if (isSharedRef.current) {
      sharedStop = null
      isSharedRef.current = false
    }
    setPlaying(false)
    setLoading(false)
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      stop()
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current)
        urlRef.current = null
        urlMediaIdRef.current = null
      }
    }
  }, [stop])

  const play = useCallback(async (isAuto: boolean) => {
    playCount += 1
    sharedStop?.()
    sharedStop = stop
    isSharedRef.current = true
    setLoading(true)

    const run = ++runRef.current
    const isStale = () => !mountedRef.current || run !== runRef.current
    const audio = isAuto ? getAutoElement() : (ownAudioRef.current ??= new Audio())
    audioRef.current = audio
    // The silent clip must not reach the handler of an earlier play on this element.
    audio.onended = null
    audio.src = SILENT_WAV
    try {
      await audio.play()
    }
    catch {
      // The gesture unlock can be rejected. The real clip still plays.
    }

    try {
      if (urlRef.current && urlMediaIdRef.current !== mediaId) {
        URL.revokeObjectURL(urlRef.current)
        urlRef.current = null
        urlMediaIdRef.current = null
      }

      let url = urlRef.current
      if (!url) {
        const version = imported && deckId && factId
          ? await resolveImportedMediaVersion(deckId, factId, mediaId)
          : undefined
        if (isStale()) {
          return
        }
        const key = cacheKey(mediaId, version)
        const cached = await mediaCache.get(key)
        if (isStale()) {
          return
        }
        if (cached) {
          url = URL.createObjectURL(cached)
        }
        else {
          const data = version && version > 0
            ? await getMedia(mediaId, undefined, version)
            : await getMedia(mediaId)
          url = data.url
          try {
            await mediaCache.set(key, data.blob)
          }
          catch {
            // Playback can continue without a durable cache entry.
          }
        }
        if (isStale()) {
          if (url !== urlRef.current) {
            URL.revokeObjectURL(url)
          }
          return
        }
        urlRef.current = url
        urlMediaIdRef.current = mediaId
      }

      if (isStale()) return
      audio.src = url
      audio.onended = () => {
        stop()
        if (isAuto) onAutoPlayDone?.()
      }
      await audio.play()
      if (!isStale()) setPlaying(true)
    }
    catch (error) {
      if (isStale()) return
      stop()
      if (!isAuto) return
      // The browser wants a click or key press first, so the turn is kept for it.
      if ((error as Error | undefined)?.name === 'NotAllowedError') return 'blocked'
      onAutoPlayDone?.()
    }
    finally {
      if (!isStale()) {
        setLoading(false)
      }
    }
  }, [mediaId, stop, imported, deckId, factId, onAutoPlayDone])

  const startAuto = useEffectEvent(() => play(true))
  useEffect(() => {
    if (!autoPlay) return
    let isOver = false
    let blockedAt = 0
    const stopWaitingForGesture = () => {
      document.removeEventListener('click', retry)
      document.removeEventListener('keydown', retry)
    }
    const start = async () => {
      if (await startAuto() !== 'blocked' || isOver) return
      blockedAt = playCount
      document.addEventListener('click', retry)
      document.addEventListener('keydown', retry)
    }
    function retry() {
      stopWaitingForGesture()
      // The click may have started a clip itself: React, also listening on the document, hears it first.
      if (playCount === blockedAt) start()
    }
    // A turn that comes while the page is hidden waits until it is shown.
    const startWhenShown = () => {
      if (document.visibilityState === 'hidden') return
      document.removeEventListener('visibilitychange', startWhenShown)
      start()
    }
    document.addEventListener('visibilitychange', startWhenShown)
    startWhenShown()
    return () => {
      isOver = true
      stopWaitingForGesture()
      document.removeEventListener('visibilitychange', startWhenShown)
      // A clip the user started is left alone.
      if (isAutoElement(audioRef.current)) stop()
    }
  }, [autoPlay, stop])

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    if (playing) stop()
    else play(false)
  }

  const label = playing
    ? t('common.pause', { name: t('term.audio') })
    : t('common.play', { name: t('term.audio') })

  // Native <button>: HeroUI AppButton press handling would fight AG Grid / ListBox
  // stopPropagation on mouse/keyboard and this control's compact icon-only chrome.
  return (
    <button
      type="button"
      tabIndex={0}
      data-testid="facts-audio-play"
      className={className}
      aria-label={label}
      title={label}
      disabled={loading}
      onMouseDown={(e) => {
        e.stopPropagation()
        e.preventDefault()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.stopPropagation()
        }
      }}
      onClick={handleClick}
    >
      {loading
        ? <Loader2 className="size-3.5 animate-spin" aria-hidden />
        : playing
          ? <Pause className="size-3.5" aria-hidden />
          : <Play className="size-3.5 fill-current" aria-hidden />}
    </button>
  )
}
