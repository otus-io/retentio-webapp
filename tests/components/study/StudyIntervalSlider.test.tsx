import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

import StudyIntervalSlider from '@/components/study/StudyIntervalSlider'
import type { IntervalRange } from '@/modules/cards/cards.schema'

const range: IntervalRange = { min: 500, max: 4000, def: 2000 }

function setup(r: IntervalRange = range, value = r.def, isDisabled = false) {
  const onChange = vi.fn()
  const onCommit = vi.fn()
  const props = { range: r, value, onChange, onCommit, isDisabled, format: (s: number) => `${s}s` }
  const view = render(<StudyIntervalSlider {...props} />)
  const slider = screen.getByLabelText('next-review') as HTMLInputElement
  const rerender = (next: Partial<typeof props>) => view.rerender(<StudyIntervalSlider {...props} {...next} />)
  return { ...view, slider, onChange, onCommit, rerender }
}

const wrapper = (container: HTMLElement) => container.firstElementChild as HTMLElement

describe('StudyIntervalSlider', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('passes the range bounds through and keeps max above min for a collapsed range', () => {
    const { slider, unmount } = setup()
    expect([slider.min, slider.max]).toEqual(['500', '4000'])
    unmount()
    const collapsed = setup({ min: 300, max: 300, def: 300 })
    expect([collapsed.slider.min, collapsed.slider.max]).toEqual(['300', '301'])
  })

  it('shows the captions, the tap hint and ruler ticks, but no interval at rest', () => {
    const { container } = setup()
    expect(screen.getByText('hard')).toBeTruthy()
    expect(screen.getByText('easy')).toBeTruthy()
    expect(screen.getByText('scale-hint')).toBeTruthy()
    const ticks = container.querySelectorAll('[aria-hidden] > span')
    expect(ticks).toHaveLength(21)
    expect([...ticks].filter((t) => t.className.includes('h-2.5'))).toHaveLength(5)
    expect(screen.queryByText('2000s')).toBeNull()
  })

  it('marks the value with a face that frowns at Hard, smiles at Easy and is neutral when collapsed', () => {
    const mouth = () => screen.getByTestId('scale-face-mouth').getAttribute('d')
    const { unmount } = setup(range, range.min)
    expect(mouth()).toBe('M9 18.5 Q14 14 19 18.5')
    unmount()
    const easy = setup(range, range.max)
    expect(mouth()).toBe('M9 18.5 Q14 23 19 18.5')
    easy.unmount()
    setup({ min: 300, max: 300, def: 300 })
    expect(mouth()).toBe('M9 18.5 Q14 18.5 19 18.5')
  })

  it('reports drags and commits the released value right away, then fades out', () => {
    const { container, slider, onChange, onCommit } = setup()
    fireEvent.change(slider, { target: { value: '3000' } })
    expect(onChange).toHaveBeenCalledWith(3000)

    fireEvent.pointerDown(slider)
    fireEvent.mouseUp(slider, { target: { value: '3000' } })
    expect(onCommit).toHaveBeenCalledWith(3000)
    expect(wrapper(container).className).toContain('opacity-0')
  })

  it('clamps the committed value to the real range when it collapses', () => {
    const { slider, onCommit } = setup({ min: 300, max: 300, def: 300 })
    fireEvent.change(slider, { target: { value: '301' } })
    fireEvent.pointerDown(slider)
    fireEvent.mouseUp(slider)
    expect(onCommit).toHaveBeenCalledWith(300)
  })

  it('fades out while disabled and becomes usable again after a failed submit', () => {
    const { container, slider, rerender } = setup()
    fireEvent.pointerDown(slider)
    fireEvent.mouseUp(slider)
    rerender({ isDisabled: true })
    expect(wrapper(container).className).toContain('opacity-0')
    rerender({ isDisabled: false })
    expect(wrapper(container).className).not.toContain('opacity-0')
  })

  it('does not lose the review when unmounted right after a tap', () => {
    const { slider, onCommit, unmount } = setup()
    fireEvent.pointerDown(slider)
    fireEvent.mouseUp(slider)
    unmount()
    expect(onCommit).toHaveBeenCalledTimes(1)
  })

  it('does not commit on keyboard steps; Enter commits the current value once', () => {
    const { container, slider, onCommit } = setup(range, 2500)
    fireEvent.mouseUp(slider)
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    act(() => vi.advanceTimersByTime(500))
    expect(onCommit).not.toHaveBeenCalled()

    fireEvent.keyDown(slider, { key: 'Enter' })
    expect(wrapper(container).className).toContain('opacity-0')
    fireEvent.keyDown(slider, { key: 'Enter' })
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenCalledWith(2500)
  })

  it('does not let an earlier press outside the slider turn a key step into a commit', () => {
    const { slider, onCommit } = setup()
    fireEvent.pointerDown(screen.getByText('scale-hint'))
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    fireEvent.mouseUp(slider)
    act(() => vi.advanceTimersByTime(500))
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('shows the interval right away while the thumb has keyboard focus', () => {
    setup(range, 900)
    const thumb = screen.getByTestId('slider-thumb')
    fireEvent.focus(thumb)
    expect(screen.getByText('900s')).toBeTruthy()
    fireEvent.blur(thumb)
    expect(screen.queryByText('900s')).toBeNull()
  })

  it('reveals the interval only after the thumb is held, never on a quick tap', () => {
    setup(range, 900)
    const thumb = screen.getByTestId('slider-thumb')

    fireEvent.mouseDown(thumb)
    act(() => vi.advanceTimersByTime(100))
    fireEvent.mouseUp(thumb)
    act(() => vi.advanceTimersByTime(500))
    expect(screen.queryByText('900s')).toBeNull()

    fireEvent.mouseDown(thumb)
    act(() => vi.advanceTimersByTime(299))
    expect(screen.queryByText('900s')).toBeNull()
    act(() => vi.advanceTimersByTime(1))
    expect(screen.getByText('900s')).toBeTruthy()
    fireEvent.mouseUp(thumb)
    expect(screen.queryByText('900s')).toBeNull()
  })

  it('forwards values inside the range unchanged', () => {
    const { slider, onChange } = setup()
    fireEvent.change(slider, { target: { value: '1200' } })
    expect(onChange).toHaveBeenCalledWith(1200)
  })

  it('caps the value at range.max when the range collapses', () => {
    const { slider, onChange } = setup({ min: 300, max: 300, def: 300 })
    fireEvent.change(slider, { target: { value: '301' } })
    expect(onChange).toHaveBeenCalledWith(300)
  })

  it('ignores Enter while disabled', () => {
    const { slider, onCommit } = setup(range, 2500, true)
    fireEvent.keyDown(slider, { key: 'Enter' })
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('grows the face while dragging instead of keeping the hover size', () => {
    setup()
    const face = () => screen.getByTestId('scale-face').className
    expect(face()).toContain('group-hover/scale:scale-110')
    fireEvent.mouseDown(screen.getByTestId('slider-thumb'))
    expect(face()).toContain('scale-115')
    expect(face()).not.toContain('group-hover/scale:scale-110')
  })
})
