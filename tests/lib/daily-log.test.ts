import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isLoggedToday, localDay, logToday } from '@/lib/daily-log'

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => { items.set(k, v) },
  }
}

describe('daily log', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 5, 23, 59))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('remembers an entry until the local day ends, per kind and id', () => {
    expect(localDay()).toBe('2026-01-05')
    expect(isLoggedToday('study-celebrated', 'd1')).toBe(false)
    logToday('study-celebrated', 'd1')
    expect(isLoggedToday('study-celebrated', 'd1')).toBe(true)
    expect(isLoggedToday('study-celebrated', 'd1/t1')).toBe(false)
    expect(isLoggedToday('postpone-answered', 'd1')).toBe(false)
    vi.setSystemTime(new Date(2026, 0, 6, 0, 1))
    expect(isLoggedToday('study-celebrated', 'd1')).toBe(false)
  })

  it('works without storage', () => {
    const blocked = () => { throw new Error('blocked') }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    expect(() => logToday('study-celebrated', 'd1')).not.toThrow()
    expect(isLoggedToday('study-celebrated', 'd1')).toBe(false)
  })
})
