'use client'

import { Card } from '@heroui/react'
import clsx from 'clsx'
import type { MouseEvent, ReactNode } from 'react'

interface StudyFlipCardProps {
  revealed: boolean
  onFlip: () => void
  label: string
  /** Shown in the top-right corner on both sides; the card does not flip with it. */
  menu?: ReactNode
  front: ReactNode
  back: ReactNode
}

/**
 * Clicks on controls inside the card (audio, media, menu) must not flip it, nor clicks in the menu's popover,
 * which React bubbles up from its portal outside the card.
 */
const isInteractive = (e: MouseEvent) =>
  !e.currentTarget.contains(e.target as Node) || !!(e.target as HTMLElement).closest('button, a, input, audio, video')

// Each face sits on its own compositor layer and scrolls in an inner box, so the rotating element itself never
// scrolls or repaints its scrollbar mid-flip.
const FACE = 'absolute inset-0 py-0 backface-hidden will-change-transform'
const FACE_SCROLL = 'flex min-h-0 flex-1 flex-col justify-center overflow-y-auto py-6'

/**
 * Study card that flips around the Y axis, like the mobile app. A click anywhere on it flips it; keyboard users
 * get a flip button that only shows while it has focus, so they can turn back to the question too.
 */
export default function StudyFlipCard({ revealed, onFlip, label, menu, front, back }: StudyFlipCardProps) {
  return (
    <div
      className="relative h-[min(60vh,28rem)] cursor-pointer perspective-[2000px]"
      onClick={(e) => {
        if (!isInteractive(e)) onFlip()
      }}
    >
      <div
        className={clsx(
          'relative size-full transition-transform duration-300 ease-in-out transform-3d',
          revealed && 'rotate-y-180',
        )}
      >
        <Card className={FACE}>
          <div className={FACE_SCROLL}>{front}</div>
        </Card>
        {/* Always mounted, so its media is loaded before the flip and nothing pops in or goes blank mid-turn;
            inert and aria-hidden keep the answer out of reach until revealed. */}
        <Card className={clsx(FACE, 'rotate-y-180')}>
          <div className={FACE_SCROLL} inert={!revealed} aria-hidden={!revealed}>{back}</div>
        </Card>
      </div>
      <button
        type="button"
        aria-pressed={revealed}
        className={clsx(
          'sr-only z-10 rounded-full bg-default px-3 py-1 text-sm',
          'focus-visible:not-sr-only focus-visible:absolute focus-visible:left-3 focus-visible:top-3',
          'outline-none focus-visible:ring-2 focus-visible:ring-focus',
        )}
        onClick={onFlip}
      >
        {label}
      </button>
      {menu && <div className="absolute right-3 top-3 z-10">{menu}</div>}
    </div>
  )
}
