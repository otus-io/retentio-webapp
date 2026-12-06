import { fireEvent, render, screen } from '@testing-library/react'
import { createPortal } from 'react-dom'
import { describe, expect, it, vi } from 'vitest'
import StudyFlipCard from '@/components/study/StudyFlipCard'

describe('StudyFlipCard', () => {
  it('does not flip on clicks in a popover the menu portals outside the card', () => {
    const onFlip = vi.fn()
    const menu = createPortal(<div>menu item</div>, document.body)
    render(<StudyFlipCard revealed={false} onFlip={onFlip} label="flip" menu={menu} front="front" back="back" />)
    fireEvent.click(screen.getByText('menu item'))
    expect(onFlip).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('front'))
    expect(onFlip).toHaveBeenCalledTimes(1)
  })

  it('leaves the corner empty without a menu', () => {
    const { container } = render(<StudyFlipCard revealed onFlip={vi.fn()} label="flip" front="front" back="back" />)
    expect(container.querySelector('.top-3')).toBeNull()
    expect(screen.getByText('back')).toBeTruthy()
  })
})
