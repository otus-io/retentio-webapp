import { describe, expect, it } from 'vitest'
import { initialOf, normalizePath, shownName, userLabel } from '@/utils/string'

describe('normalizePath', () => {
  it('根路径 / 保持不变', () => {
    expect(normalizePath('/')).toBe('/')
  })

  it('去掉末尾 /index', () => {
    expect(normalizePath('/about/index')).toBe('/about')
  })

  it('去掉末尾 /', () => {
    expect(normalizePath('/about/')).toBe('/about')
  })

  it('同时有 /index 和末尾 / 时最终去掉 /index', () => {
    expect(normalizePath('/about/index/')).toBe('/about')
  })

  it('普通路径不变', () => {
    expect(normalizePath('/about')).toBe('/about')
  })

  it('多层路径去掉末尾 /', () => {
    expect(normalizePath('/a/b/c/')).toBe('/a/b/c')
  })
})

describe('shownName', () => {
  it('prefers the display name, falling back to the username', () => {
    expect(shownName('user8k2m', 'Ally')).toBe('Ally')
    expect(shownName('user8k2m', '')).toBe('user8k2m')
    expect(shownName('user8k2m')).toBe('user8k2m')
  })
})

describe('initialOf', () => {
  it('upper-cases the first character and keeps emoji whole', () => {
    expect(initialOf('ally')).toBe('A')
    expect(initialOf('😀 Kai')).toBe('😀')
    expect(initialOf('👍🏽 Kai')).toBe('👍🏽')
    expect(initialOf('👩‍👩‍👧 Kai')).toBe('👩‍👩‍👧')
    expect(initialOf('')).toBe('')
  })
})

describe('userLabel', () => {
  it('shows the display name, or @username without one', () => {
    expect(userLabel('alice', 'Alice T.')).toBe('Alice T.')
    expect(userLabel('alice')).toBe('@alice')
  })
})
