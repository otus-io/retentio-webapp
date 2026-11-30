import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

import StudyIntervalSlider from '@/components/study/StudyIntervalSlider'

function renderSlider(min: number, max: number) {
  render(
    <StudyIntervalSlider
      range={{ min, max, def: min }}
      value={min}
      onChange={vi.fn()}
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
})
