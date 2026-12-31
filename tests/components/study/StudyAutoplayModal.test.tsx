import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@heroui/react', async () => {
  const mock = (await import('../../helpers/heroui')).herouiMock() as unknown as Record<string, unknown>
  const Part = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  // A backdrop that can be dismissed.
  const Backdrop = ({ children, onOpenChange }: { children: ReactNode, onOpenChange: (v: boolean) => void }) => (
    <div>
      <button type="button" onClick={() => onOpenChange(true)}>reopen</button>
      <button type="button" onClick={() => onOpenChange(false)}>dismiss</button>
      {children}
    </div>
  )
  const Modal = { Backdrop, Container: Part, Dialog: Part, CloseTrigger: Part, Header: Part, Heading: Part, Body: Part, Footer: Part }
  return { Modal, Switch: mock.Switch }
})
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('@/components/app/AppButton', async () => ({ default: (await import('../../helpers/heroui')).AppButtonMock }))

import StudyAutoplayModal from '@/components/study/StudyAutoplayModal'

describe('StudyAutoplayModal', () => {
  it('switches columns on and off, and closes when dismissed', () => {
    const onChange = vi.fn()
    const onClose = vi.fn()
    render(
      <StudyAutoplayModal fields={['Word', 'Note']} columns={new Set(['Word'])} onChange={onChange} onClose={onClose} />,
    )
    fireEvent.click(screen.getByRole('switch', { name: 'Word' }))
    expect([...onChange.mock.calls[0][0]]).toEqual([])
    fireEvent.click(screen.getByRole('switch', { name: 'Note' }))
    expect([...onChange.mock.calls[1][0]]).toEqual(['Word', 'Note'])
    fireEvent.click(screen.getByText('reopen'))
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('dismiss'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
