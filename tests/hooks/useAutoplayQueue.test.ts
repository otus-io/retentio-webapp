import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useAutoplayQueue } from '@/hooks/useAutoplayQueue'

describe('useAutoplayQueue', () => {
  it('moves on only for the item whose turn it is, and starts over', () => {
    const view = renderHook(({ items, active }) => useAutoplayQueue(items, active), {
      initialProps: { items: [0, 2], active: true },
    })
    act(() => view.result.current.done(2))
    expect(view.result.current.turn).toBe(0)
    act(() => view.result.current.done(0))
    expect(view.result.current.turn).toBe(2)
    view.rerender({ items: [0, 2], active: false })
    expect(view.result.current.turn).toBeUndefined()
    view.rerender({ items: [0, 2], active: true })
    expect(view.result.current.turn).toBe(0)
    view.rerender({ items: [1], active: true })
    expect(view.result.current.turn).toBe(1)
  })
})
