/** Per-deck columns whose audio plays by itself, none by default; kept on this device. */
const key = (deckId: string) => `audio_autoplay_columns_${deckId}`

export function loadAutoplayColumns(deckId: string): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key(deckId)) ?? '[]')
    return new Set(Array.isArray(saved) ? saved.filter((c): c is string => typeof c === 'string') : [])
  } catch {
    return new Set()
  }
}

export function saveAutoplayColumns(deckId: string, columns: ReadonlySet<string>) {
  try {
    localStorage.setItem(key(deckId), JSON.stringify([...columns]))
  } catch {
    // The choice then only lasts as long as the page.
  }
}

/** Short silent clip so playback starts inside the click gesture, before the file download. */
export const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='

/** One element for all autoplay, as Safari only lets an element play by itself once a gesture has started it. */
let autoElement: HTMLAudioElement | null = null
let isAutoUnlocked = false

export const getAutoElement = () => (autoElement ??= new Audio())
export const isAutoElement = (audio: HTMLAudioElement | null) => audio !== null && audio === autoElement

/** Call from a click or key press before audio is to play by itself. */
export function unlockAutoplay() {
  if (isAutoUnlocked) return
  isAutoUnlocked = true
  const audio = getAutoElement()
  // A clip that is playing already needs no unlock, and must not be replaced.
  if (audio.src && !audio.paused) return
  audio.src = SILENT_WAV
  audio.play()?.catch(() => {
    isAutoUnlocked = false
  })
}
