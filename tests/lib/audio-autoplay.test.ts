import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const audios: MockAudio[] = []

class MockAudio {
  src = ''
  paused = true
  play = vi.fn().mockResolvedValue(undefined)
  constructor() {
    audios.push(this)
  }
}

const load = () => import('@/lib/audio-autoplay')

beforeEach(() => {
  vi.resetModules()
  audios.length = 0
  const items = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => { items.set(k, v) },
  })
  vi.stubGlobal('Audio', MockAudio)
})
afterEach(() => vi.unstubAllGlobals())

describe('autoplay columns', () => {
  it('are kept per deck, none by default', async () => {
    const { loadAutoplayColumns, saveAutoplayColumns } = await load()
    expect(loadAutoplayColumns('d1').size).toBe(0)
    saveAutoplayColumns('d1', new Set(['Word']))
    expect([...loadAutoplayColumns('d1')]).toEqual(['Word'])
    expect(loadAutoplayColumns('d2').size).toBe(0)
  })

  it('ignores unreadable values and unavailable storage', async () => {
    const { loadAutoplayColumns, saveAutoplayColumns } = await load()
    for (const saved of ['{', '{}', '[1]']) {
      localStorage.setItem('audio_autoplay_columns_d1', saved)
      expect(loadAutoplayColumns('d1').size).toBe(0)
    }
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('full') } })
    expect(() => saveAutoplayColumns('d1', new Set(['Word']))).not.toThrow()
  })
})

describe('unlockAutoplay', () => {
  it('starts the shared element once', async () => {
    const { unlockAutoplay, getAutoElement, isAutoElement, SILENT_WAV } = await load()
    expect(isAutoElement(null)).toBe(false)
    unlockAutoplay()
    unlockAutoplay()
    expect(audios).toHaveLength(1)
    expect(audios[0].src).toBe(SILENT_WAV)
    expect(audios[0].play).toHaveBeenCalledTimes(1)
    expect(isAutoElement(getAutoElement())).toBe(true)
  })

  it('leaves a playing clip alone', async () => {
    const { unlockAutoplay, getAutoElement } = await load()
    Object.assign(getAutoElement(), { src: 'blob:clip', paused: false })
    unlockAutoplay()
    expect(audios[0].src).toBe('blob:clip')
  })

  it('tries again after being refused', async () => {
    const { unlockAutoplay, getAutoElement } = await load()
    const audio = getAutoElement() as unknown as MockAudio
    audio.play.mockRejectedValueOnce(new Error('NotAllowedError'))
    unlockAutoplay()
    await Promise.resolve()
    await Promise.resolve()
    unlockAutoplay()
    expect(audio.play).toHaveBeenCalledTimes(2)
  })
})
