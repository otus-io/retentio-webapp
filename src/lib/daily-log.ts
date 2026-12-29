/** Remembers in this browser that something was done today (local date), per kind and id. */
export type DailyLogKind = 'postpone-answered' | 'study-celebrated'

const storageKey = (kind: DailyLogKind, id: string) => `retentio:${kind}:${id}`

/** Local date as `YYYY-MM-DD`. */
export function localDay(date = new Date()): string {
  return date.toLocaleDateString('en-CA')
}

export function isLoggedToday(kind: DailyLogKind, id: string): boolean {
  try {
    return localStorage.getItem(storageKey(kind, id)) === localDay()
  } catch {
    return false
  }
}

export function logToday(kind: DailyLogKind, id: string) {
  try {
    localStorage.setItem(storageKey(kind, id), localDay())
  } catch {
    // Storage can be blocked or full; the prompt or animation may then show again.
  }
}
