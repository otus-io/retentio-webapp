
export function normalizePath(path: string) {
  if (path === '/') return '/'
  return path.replace(/\/$/, '').replace(/\/index$/, '')
}

/** The name to show for a user: the display name they chose, or their username. */
export function shownName(username: string, displayName?: string) {
  return displayName || username
}
