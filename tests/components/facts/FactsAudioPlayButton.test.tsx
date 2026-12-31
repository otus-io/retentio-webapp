import { describe, expect, it, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import FactsAudioPlayButton from '@/components/facts/FactsAudioPlayButton'

const mockGet = vi.fn()
const mockSet = vi.fn()
const mockGetMedia = vi.fn()
const mockResolveVersion = vi.fn()

vi.mock('@/lib/idb-cache', () => ({
  createBlobCache: () => ({
    get: (...args: unknown[]) => mockGet(...args),
    set: (...args: unknown[]) => mockSet(...args),
  }),
}))

vi.mock('@/api/media', () => ({
  getMedia: (...args: unknown[]) => mockGetMedia(...args),
  resolveImportedMediaVersion: (...args: unknown[]) => mockResolveVersion(...args),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: { name?: string }) => {
    if (key === 'common.play') return `Play ${params?.name ?? ''}`
    if (key === 'common.pause') return `Pause ${params?.name ?? ''}`
    if (key === 'term.audio') return 'Audio'
    return key
  },
}))

const audioInstances: MockAudio[] = []

class MockAudio {
  src = ''
  currentTime = 0
  onended: (() => void) | null = null
  play = vi.fn().mockResolvedValue(undefined)
  pause = vi.fn()

  constructor() {
    audioInstances.push(this)
  }
}

async function clickPlay(name = 'Play Audio') {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
  })
}

describe('FactsAudioPlayButton', () => {
  let OriginalAudio: typeof Audio

  beforeEach(() => {
    audioInstances.length = 0
    mockGet.mockReset()
    mockSet.mockReset()
    mockGetMedia.mockReset()
    mockResolveVersion.mockReset()
    OriginalAudio = globalThis.Audio
    globalThis.Audio = MockAudio as unknown as typeof Audio
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:cached')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  })

  afterEach(() => {
    globalThis.Audio = OriginalAudio
    vi.restoreAllMocks()
  })

  it('renders play button with accessible label', () => {
    render(<FactsAudioPlayButton mediaId="audio-1" />)
    expect(screen.getByRole('button', { name: 'Play Audio' })).toBeDefined()
  })

  it('fetches media, caches it, and plays', async () => {
    const blob = new Blob(['x'], { type: 'audio/mpeg' })
    mockGet.mockResolvedValue(undefined)
    mockGetMedia.mockResolvedValue({ url: 'blob:fetched', blob })
    mockSet.mockResolvedValue(undefined)

    render(<FactsAudioPlayButton mediaId="audio-1" />)
    await clickPlay()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })
    expect(mockGetMedia).toHaveBeenCalledWith('audio-1')
    expect(mockSet).toHaveBeenCalledWith('audio-1', blob)
    expect(audioInstances[0].src).toBe('blob:fetched')
    expect(audioInstances[0].play).toHaveBeenCalledTimes(2)
  })

  it('still plays when media cache write fails', async () => {
    const blob = new Blob(['x'], { type: 'audio/mpeg' })
    mockGet.mockResolvedValue(undefined)
    mockGetMedia.mockResolvedValue({ url: 'blob:fetched', blob })
    mockSet.mockRejectedValue(new Error('idb full'))

    render(<FactsAudioPlayButton mediaId="audio-1" />)
    await clickPlay()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })
    expect(audioInstances[0].src).toBe('blob:fetched')
  })

  it('revokes stale object URL when mediaId changes before replay', async () => {
    mockGet.mockResolvedValue(new Blob(['a'], { type: 'audio/mpeg' }))
    const { rerender } = render(<FactsAudioPlayButton mediaId="audio-1" />)
    await clickPlay()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })
    await clickPlay('Pause Audio')

    ;(URL.createObjectURL as ReturnType<typeof vi.fn>).mockReturnValue('blob:audio-2')
    mockGet.mockResolvedValue(new Blob(['b'], { type: 'audio/mpeg' }))
    rerender(<FactsAudioPlayButton mediaId="audio-2" />)
    await clickPlay()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:cached')
    expect(mockGet).toHaveBeenCalledWith('audio-2')
    expect(audioInstances[0].src).toBe('blob:audio-2')
  })

  it('does not start playback if another button took ownership during download', async () => {
    let resolveMedia!: (value: { url: string, blob: Blob }) => void
    let resolveCacheB!: (value: Blob | undefined) => void
    mockGet
      .mockResolvedValueOnce(undefined)
      .mockImplementationOnce(
        () => new Promise((resolve) => {
          resolveCacheB = resolve
        }),
      )
    mockGetMedia.mockImplementation(
      () => new Promise((resolve) => {
        resolveMedia = resolve
      }),
    )
    mockSet.mockResolvedValue(undefined)

    const containerA = document.body.appendChild(document.createElement('div'))
    const containerB = document.body.appendChild(document.createElement('div'))
    const { unmount: unmountA } = render(
      <FactsAudioPlayButton mediaId="audio-a" />,
      { container: containerA },
    )
    await act(async () => {
      fireEvent.click(containerA.querySelector('button')!)
    })
    await waitFor(() => {
      expect(mockGetMedia).toHaveBeenCalled()
    })

    const { unmount: unmountB } = render(
      <FactsAudioPlayButton mediaId="audio-b" />,
      { container: containerB },
    )
    await act(async () => {
      fireEvent.click(containerB.querySelector('button')!)
    })
    await waitFor(() => {
      expect(resolveCacheB).toBeTypeOf('function')
    })

    await act(async () => {
      resolveMedia({
        url: 'blob:late-a',
        blob: new Blob(['a'], { type: 'audio/mpeg' }),
      })
      await Promise.resolve()
    })
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:late-a')

    await act(async () => {
      resolveCacheB(new Blob(['b'], { type: 'audio/mpeg' }))
      await Promise.resolve()
    })
    await waitFor(() => {
      expect(containerB.querySelector('button')?.getAttribute('aria-label')).toBe('Pause Audio')
    })
    expect(containerA.querySelector('button')?.getAttribute('aria-label')).toBe('Play Audio')

    unmountA()
    unmountB()
    containerA.remove()
    containerB.remove()
  })

  it('stops Enter keydown from bubbling to a parent action', () => {
    const onKeyDown = vi.fn()
    render(
      <div onKeyDown={onKeyDown}>
        <FactsAudioPlayButton mediaId="audio-1" />
      </div>,
    )
    fireEvent.keyDown(screen.getByRole('button', { name: 'Play Audio' }), { key: 'Enter' })
    expect(onKeyDown).not.toHaveBeenCalled()
  })


  it('unlocks audio with silent wav before media fetch resolves', async () => {
    let resolveMedia!: (value: { url: string, blob: Blob }) => void
    mockGet.mockResolvedValue(undefined)
    mockGetMedia.mockImplementation(
      () => new Promise((resolve) => {
        resolveMedia = resolve
      }),
    )

    render(<FactsAudioPlayButton mediaId="audio-1" />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Play Audio' }))
    })

    await waitFor(() => {
      expect(audioInstances).toHaveLength(1)
    })
    expect(audioInstances[0].src.startsWith('data:audio/wav')).toBe(true)
    expect(audioInstances[0].play).toHaveBeenCalled()
    expect(mockGetMedia).toHaveBeenCalledWith('audio-1')

    await act(async () => {
      resolveMedia({
        url: 'blob:fetched',
        blob: new Blob(['x'], { type: 'audio/mpeg' }),
      })
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })
    expect(audioInstances[0].src).toBe('blob:fetched')
  })

  it('still plays after unlock play rejects', async () => {
    mockGet.mockResolvedValue(new Blob(['x'], { type: 'audio/mpeg' }))
    let playCalls = 0
    class UnlockFailAudio extends MockAudio {
      play = vi.fn().mockImplementation(() => {
        playCalls += 1
        if (playCalls === 1) return Promise.reject(new Error('unlock'))
        return Promise.resolve()
      })
    }
    globalThis.Audio = UnlockFailAudio as unknown as typeof Audio

    render(<FactsAudioPlayButton mediaId="audio-1" />)
    await clickPlay()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })
    expect(playCalls).toBe(2)
  })

  it('downloads imported audio with the published snapshot version', async () => {
    const blob = new Blob(['x'], { type: 'audio/mpeg' })
    mockGet.mockResolvedValue(undefined)
    mockResolveVersion.mockResolvedValue(3)
    mockGetMedia.mockResolvedValue({ url: 'blob:fetched', blob })
    mockSet.mockResolvedValue(undefined)

    render(
      <FactsAudioPlayButton mediaId="audio-1" deckId="deck-1" factId="fact-1" imported />,
    )
    await clickPlay()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })
    expect(mockResolveVersion).toHaveBeenCalledWith('deck-1', 'fact-1', 'audio-1')
    expect(mockGet).toHaveBeenCalledWith('audio-1:v3')
    expect(mockGetMedia).toHaveBeenCalledWith('audio-1', undefined, 3)
    expect(mockSet).toHaveBeenCalledWith('audio-1:v3', blob)
  })

  it('downloads imported audio without a version pin when none is published', async () => {
    const blob = new Blob(['x'], { type: 'audio/mpeg' })
    mockGet.mockResolvedValue(undefined)
    mockResolveVersion.mockResolvedValue(0)
    mockGetMedia.mockResolvedValue({ url: 'blob:fetched', blob })
    mockSet.mockResolvedValue(undefined)

    render(
      <FactsAudioPlayButton mediaId="audio-1" deckId="deck-1" factId="fact-1" imported />,
    )
    await clickPlay()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })
    expect(mockGet).toHaveBeenCalledWith('audio-1')
    expect(mockGetMedia).toHaveBeenCalledWith('audio-1')
    expect(mockSet).toHaveBeenCalledWith('audio-1', blob)
  })

  it('uses cached blob when available', async () => {
    const blob = new Blob(['cached'], { type: 'audio/mpeg' })
    mockGet.mockResolvedValue(blob)

    render(<FactsAudioPlayButton mediaId="audio-1" />)
    await clickPlay()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })
    expect(mockGetMedia).not.toHaveBeenCalled()
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob)
  })

  it('pauses when clicked while playing', async () => {
    mockGet.mockResolvedValue(new Blob(['x'], { type: 'audio/mpeg' }))

    render(<FactsAudioPlayButton mediaId="audio-1" />)
    await clickPlay()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })

    await clickPlay('Pause Audio')
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Play Audio' })).toBeDefined()
    })
    expect(audioInstances[0].pause).toHaveBeenCalled()
  })

  it('reuses object URL on second play', async () => {
    mockGet.mockResolvedValue(new Blob(['x'], { type: 'audio/mpeg' }))

    render(<FactsAudioPlayButton mediaId="audio-1" />)
    await clickPlay()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })
    await clickPlay('Pause Audio')
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Play Audio' })).toBeDefined()
    })

    mockGet.mockClear()
    ;(URL.createObjectURL as ReturnType<typeof vi.fn>).mockClear()

    await clickPlay()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })
    expect(mockGet).not.toHaveBeenCalled()
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })

  it('resets to play when audio ends', async () => {
    mockGet.mockResolvedValue(new Blob(['x'], { type: 'audio/mpeg' }))

    render(<FactsAudioPlayButton mediaId="audio-1" />)
    await clickPlay()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })

    expect(audioInstances[0].onended).toBeTypeOf('function')
    act(() => {
      audioInstances[0].onended?.()
    })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Play Audio' })).toBeDefined()
    })
  })

  it('stops the previous player when another starts', async () => {
    mockGet.mockResolvedValue(new Blob(['x'], { type: 'audio/mpeg' }))

    const { unmount: unmountA } = render(<FactsAudioPlayButton mediaId="audio-a" />)
    await clickPlay()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })

    const { unmount: unmountB } = render(<FactsAudioPlayButton mediaId="audio-b" />)
    const playB = screen.getAllByRole('button').find(
      (b) => b.getAttribute('aria-label') === 'Play Audio',
    )
    expect(playB).toBeDefined()
    await act(async () => {
      fireEvent.click(playB!)
    })

    await waitFor(() => {
      const labels = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))
      expect(labels.filter((l) => l === 'Pause Audio')).toHaveLength(1)
      expect(labels.filter((l) => l === 'Play Audio')).toHaveLength(1)
    })

    unmountA()
    unmountB()
  })

  it('handles play failure without staying in playing state', async () => {
    mockGet.mockResolvedValue(new Blob(['x'], { type: 'audio/mpeg' }))
    const playFail = vi.fn().mockRejectedValue(new Error('blocked'))
    class FailingAudio extends MockAudio {
      play = playFail
    }
    globalThis.Audio = FailingAudio as unknown as typeof Audio

    render(<FactsAudioPlayButton mediaId="audio-1" />)
    await clickPlay()

    await waitFor(() => {
      const btn = screen.getByRole('button', { name: 'Play Audio' })
      expect(btn).toBeDefined()
      expect(btn.hasAttribute('disabled')).toBe(false)
    })
  })

  it('handles fetch failure without staying in playing state', async () => {
    mockGet.mockResolvedValue(undefined)
    mockGetMedia.mockRejectedValue(new Error('network'))

    render(<FactsAudioPlayButton mediaId="audio-1" />)
    await clickPlay()

    await waitFor(() => {
      const btn = screen.getByRole('button', { name: 'Play Audio' })
      expect(btn).toBeDefined()
      expect(btn.hasAttribute('disabled')).toBe(false)
    })
  })

  it('revokes object URL on unmount', async () => {
    mockGet.mockResolvedValue(new Blob(['x'], { type: 'audio/mpeg' }))

    const { unmount } = render(<FactsAudioPlayButton mediaId="audio-1" />)
    await clickPlay()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeDefined()
    })

    unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:cached')
  })

  it('revokes fetched blob URL if unmounted during network load', async () => {
    let resolveMedia!: (value: { url: string, blob: Blob }) => void
    mockGet.mockResolvedValue(undefined)
    mockGetMedia.mockImplementation(
      () => new Promise((resolve) => {
        resolveMedia = resolve
      }),
    )
    mockSet.mockResolvedValue(undefined)

    const { unmount } = render(<FactsAudioPlayButton mediaId="audio-1" />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Play Audio' }))
    })
    await waitFor(() => {
      expect(mockGetMedia).toHaveBeenCalled()
    })

    unmount()

    await act(async () => {
      resolveMedia({
        url: 'blob:orphaned-fetch',
        blob: new Blob(['x'], { type: 'audio/mpeg' }),
      })
      await Promise.resolve()
    })

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:orphaned-fetch')
  })

  it('does not create an object URL if unmounted during cache lookup', async () => {
    let resolveCache!: (value: Blob) => void
    mockGet.mockImplementation(
      () => new Promise((resolve) => {
        resolveCache = resolve
      }),
    )

    const { unmount } = render(<FactsAudioPlayButton mediaId="audio-1" />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Play Audio' }))
    })
    await waitFor(() => {
      expect(mockGet).toHaveBeenCalled()
    })

    unmount()

    await act(async () => {
      resolveCache(new Blob(['cached'], { type: 'audio/mpeg' }))
      await Promise.resolve()
    })

    expect(URL.createObjectURL).not.toHaveBeenCalled()
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
  })

  it('keeps mousedown from bubbling to the cell', () => {
    const onMouseDown = vi.fn()
    render(
      <div onMouseDown={onMouseDown}>
        <FactsAudioPlayButton mediaId="audio-1" />
      </div>,
    )
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Play Audio' }))
    expect(onMouseDown).not.toHaveBeenCalled()
  })

  it('applies custom className', () => {
    render(<FactsAudioPlayButton mediaId="audio-1" className="custom-class" />)
    expect(screen.getByRole('button').className).toContain('custom-class')
  })

  it('unmounts safely before any playback', () => {
    const { unmount } = render(<FactsAudioPlayButton mediaId="audio-1" />)
    unmount()
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
  })

  it('stops Space from bubbling and lets other keys through', () => {
    const onKeyDown = vi.fn()
    render(
      <div onKeyDown={onKeyDown}>
        <FactsAudioPlayButton mediaId="audio-1" />
      </div>,
    )
    const button = screen.getByRole('button', { name: 'Play Audio' })
    fireEvent.keyDown(button, { key: ' ' })
    expect(onKeyDown).not.toHaveBeenCalled()
    fireEvent.keyDown(button, { key: 'Escape' })
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('does not download if unmounted while resolving an imported version', async () => {
    let resolveVersion!: (version: number) => void
    mockResolveVersion.mockImplementation(
      () => new Promise((resolve) => {
        resolveVersion = resolve
      }),
    )

    const { unmount } = render(
      <FactsAudioPlayButton mediaId="audio-1" deckId="deck-1" factId="fact-1" imported />,
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Play Audio' }))
    })
    await waitFor(() => {
      expect(mockResolveVersion).toHaveBeenCalledWith('deck-1', 'fact-1', 'audio-1')
    })

    unmount()
    await act(async () => {
      resolveVersion(3)
      await Promise.resolve()
    })

    expect(mockGet).not.toHaveBeenCalled()
    expect(mockGetMedia).not.toHaveBeenCalled()
  })

  it('does not revoke an abandoned download that produced no object url', async () => {
    let resolveSet!: () => void
    mockGet.mockResolvedValue(undefined)
    mockGetMedia.mockResolvedValue({ url: null, blob: new Blob(['x']) })
    mockSet.mockImplementation(
      () => new Promise((resolve) => {
        resolveSet = resolve
      }),
    )

    const { unmount } = render(<FactsAudioPlayButton mediaId="audio-1" />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Play Audio' }))
    })
    await waitFor(() => {
      expect(mockSet).toHaveBeenCalledWith('audio-1', expect.any(Blob))
    })

    unmount()
    ;(URL.revokeObjectURL as ReturnType<typeof vi.fn>).mockClear()
    await act(async () => {
      resolveSet()
      await Promise.resolve()
    })
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
  })

  it('does not download if another player takes over while the version resolves', async () => {
    let resolveVersion!: (version: number) => void
    let resolveCacheB!: (value: Blob | undefined) => void
    mockResolveVersion.mockImplementation(
      () => new Promise((resolve) => {
        resolveVersion = resolve
      }),
    )
    mockGet.mockImplementation(
      () => new Promise((resolve) => {
        resolveCacheB = resolve
      }),
    )

    const containerA = document.body.appendChild(document.createElement('div'))
    const containerB = document.body.appendChild(document.createElement('div'))
    const { unmount: unmountA } = render(
      <FactsAudioPlayButton mediaId="audio-a" deckId="deck-1" factId="fact-1" imported />,
      { container: containerA },
    )
    await act(async () => {
      fireEvent.click(containerA.querySelector('button')!)
    })
    await waitFor(() => {
      expect(mockResolveVersion).toHaveBeenCalledWith('deck-1', 'fact-1', 'audio-a')
    })

    const { unmount: unmountB } = render(
      <FactsAudioPlayButton mediaId="audio-b" />,
      { container: containerB },
    )
    await act(async () => {
      fireEvent.click(containerB.querySelector('button')!)
    })
    await waitFor(() => {
      expect(resolveCacheB).toBeTypeOf('function')
    })

    await act(async () => {
      resolveVersion(4)
      await Promise.resolve()
    })
    expect(mockGet.mock.calls.map((call) => call[0])).toEqual(['audio-b'])
    expect(mockGetMedia).not.toHaveBeenCalled()
    expect(containerA.querySelector('button')?.getAttribute('aria-label')).toBe('Play Audio')
    expect(containerA.querySelector('button')?.hasAttribute('disabled')).toBe(false)

    unmountA()
    unmountB()
    containerA.remove()
    containerB.remove()
  })
})

describe('FactsAudioPlayButton autoplay', () => {
  let OriginalAudio: typeof Audio
  const done = vi.fn()
  const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })
  const auto = () => audioInstances[0]

  beforeAll(() => { audioInstances.length = 0 })
  beforeEach(() => {
    done.mockReset()
    OriginalAudio = globalThis.Audio
    globalThis.Audio = MockAudio as unknown as typeof Audio
    mockGet.mockReset().mockResolvedValue(new Blob(['x']))
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:cached')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  })
  afterEach(() => {
    globalThis.Audio = OriginalAudio
    vi.restoreAllMocks()
  })

  const button = (autoPlay: boolean, mediaId = 'a1') => (
    <FactsAudioPlayButton mediaId={mediaId} autoPlay={autoPlay} onAutoPlayDone={done} />
  )

  it('plays by itself and reports the end', async () => {
    render(button(true))
    await flush()
    expect(auto().src).toBe('blob:cached')
    expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeTruthy()
    act(() => auto().onended?.())
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('stops when its turn is over, e.g. on a flip', async () => {
    const view = render(button(true))
    await flush()
    auto().pause.mockClear()
    view.rerender(button(false))
    await flush()
    expect(auto().pause).toHaveBeenCalled()
    expect(done).not.toHaveBeenCalled()
  })

  it('ends without reporting when another clip is tapped', async () => {
    render(<>{button(true)}<FactsAudioPlayButton mediaId="a2" /></>)
    await flush()
    await clickPlay('Play Audio')
    expect(screen.getAllByRole('button', { name: 'Pause Audio' })).toHaveLength(1)
    expect(done).not.toHaveBeenCalled()
  })

  it('passes its turn on when it cannot play', async () => {
    mockGet.mockResolvedValue(undefined)
    mockGetMedia.mockRejectedValue(new Error('offline'))
    render(button(true))
    await flush()
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('waits for a hidden page to be shown', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    render(button(true))
    await flush()
    fireEvent(document, new Event('visibilitychange'))
    expect(mockGet).not.toHaveBeenCalled()
    visibility.mockReturnValue('visible')
    fireEvent(document, new Event('visibilitychange'))
    await flush()
    expect(mockGet).toHaveBeenCalledTimes(1)
  })

  it.each(['resolves', 'rejects'])('gives up when its turn ends while the clip %s late', async (outcome) => {
    let settle = () => {}
    mockGet.mockReturnValue(new Promise((resolve, reject) => {
      settle = () => (outcome === 'resolves' ? resolve(new Blob(['x'])) : reject(new Error('gone')))
    }))
    const view = render(button(true))
    await flush()
    view.rerender(button(false))
    auto().src = ''
    await act(async () => settle())
    await flush()
    expect(auto().src).toBe('')
    expect(done).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Play Audio' }).hasAttribute('disabled')).toBe(false)
  })

  it('drops a clip downloaded after its turn ended', async () => {
    mockGet.mockResolvedValue(undefined)
    let arrive = () => {}
    mockGetMedia.mockReturnValue(new Promise((resolve) => {
      arrive = () => resolve({ url: 'blob:late', blob: new Blob(['x']) })
    }))
    mockSet.mockResolvedValue(undefined)
    const view = render(button(true))
    await flush()
    view.rerender(button(false))
    await act(async () => arrive())
    await flush()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:late')
  })

  it('does not start a loaded clip when its turn ends before playback', async () => {
    const view = render(button(true))
    await flush()
    view.rerender(button(false))
    let unlock = () => {}
    auto().play.mockImplementationOnce(() => new Promise<void>((resolve) => { unlock = resolve }))
    view.rerender(button(true))
    view.rerender(button(false))
    auto().src = ''
    await act(async () => unlock())
    await flush()
    expect(auto().src).toBe('')
  })

  it('does not let the silent clip reach an earlier play', async () => {
    const view = render(button(true))
    await flush()
    view.rerender(button(false))
    auto().play.mockImplementationOnce(async () => { auto().onended?.() })
    view.rerender(button(true))
    await flush()
    expect(done).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeTruthy()
  })

  /** The browser refuses both the silent clip and the real one. */
  const block = () => {
    const refuse = () => Promise.reject(new DOMException('gesture needed', 'NotAllowedError'))
    auto().play.mockImplementationOnce(refuse).mockImplementationOnce(refuse)
  }

  it.each(['click', 'keyDown'] as const)('keeps its turn until a %s when the browser refuses', async (gesture) => {
    const view = render(button(true))
    await flush()
    view.rerender(button(false))
    block()
    view.rerender(button(true))
    await flush()
    expect(done).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Play Audio' })).toBeTruthy()
    await act(async () => { fireEvent[gesture](document.body) })
    await flush()
    expect(screen.getByRole('button', { name: 'Pause Audio' })).toBeTruthy()
  })

  it('stops waiting for a gesture when its turn ends', async () => {
    const view = render(button(true))
    await flush()
    view.rerender(button(false))
    block()
    view.rerender(button(true))
    await flush()
    view.rerender(button(false))
    auto().play.mockClear()
    await act(async () => { fireEvent.click(document.body) })
    await flush()
    expect(auto().play).not.toHaveBeenCalled()
  })

  it('gives way to a clip the user started meanwhile', async () => {
    const tree = (autoPlay: boolean) => <>{button(autoPlay)}<FactsAudioPlayButton mediaId="a2" /></>
    const view = render(tree(false))
    block()
    view.rerender(tree(true))
    await flush()
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Play Audio' })[1]) })
    await flush()
    auto().play.mockClear()
    await act(async () => { fireEvent.click(document.body) })
    await flush()
    expect(auto().play).not.toHaveBeenCalled()
    expect(screen.getAllByRole('button', { name: 'Pause Audio' })).toHaveLength(1)
  })
})
