
export function normalizePath(path: string) {
  if (path === '/') return '/'
  return path.replace(/\/$/, '').replace(/\/index$/, '')
}

/** The name to show for a user: the display name they chose, or their username. */
export function shownName(username: string, displayName?: string) {
  return displayName || username
}

/** The first character of name, upper-cased, kept whole for emoji and other multi-unit characters. */
export function initialOf(name: string) {
  return (Array.from(name)[0] ?? '').toUpperCase()
}

/** A person as shown in the shared catalog: their display name, or `@username`. */
export function userLabel(username: string, displayName?: string) {
  return displayName || `@${username}`
}
