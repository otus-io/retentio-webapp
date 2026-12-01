import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

import StudyIntervalSlider from '@/components/study/StudyIntervalSlider'

function renderSlider(min: number, max: number, onChange = vi.fn()) {
  render(
    <StudyIntervalSlider
      range={{ min, max, def: min }}
      value={min}
      onChange={onChange}
      isDisabled={false}
      format={String}
    />,
  )
  return screen.getByLabelText('next-review') as HTMLInputElement
}

describe('StudyIntervalSlider', () => {
  it('passes the range bounds through', () => {
    const slider = renderSlider(500, 4000)
    expect(slider.min).toBe('500')
    expect(slider.max).toBe('4000')
  })

  it('keeps max above min when the range collapses to one point', () => {
    const slider = renderSlider(300, 300)
    expect(slider.min).toBe('300')
    expect(slider.max).toBe('301')
  })

  it('forwards values inside the range unchanged', () => {
    const onChange = vi.fn()
    fireEvent.change(renderSlider(500, 4000, onChange), { target: { value: '1200' } })
    expect(onChange).toHaveBeenCalledWith(1200)
  })

  it('caps the value at range.max when the range collapses', () => {
    const onChange = vi.fn()
    fireEvent.change(renderSlider(300, 300, onChange), { target: { value: '301' } })
    expect(onChange).toHaveBeenCalledWith(300)
  })
})
