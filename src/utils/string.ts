
export function normalizePath(path: string) {
  if (path === '/') return '/'
  return path.replace(/\/$/, '').replace(/\/index$/, '')
}

/** The name to show for a user: the display name they chose, or their username. */
export function shownName(username: string, displayName?: string) {
  return displayName || username
}

/** The first character of name as people see it (a whole emoji, skin tone included), upper-cased. */
export function initialOf(name: string) {
  const [first] = new Intl.Segmenter().segment(name)
  return (first?.segment ?? '').toUpperCase()
}

/** A person as shown in the shared catalog: their display name, or `@username`. */
export function userLabel(username: string, displayName?: string) {
  return displayName || `@${username}`
}

/** A name to compare by: ignoring case, width and surrounding spaces. */
export function textKey(text: string) {
  return text.trim().normalize('NFKC').toLowerCase()
}
