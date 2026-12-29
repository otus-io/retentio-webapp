'use client'

import AppButton from '@/components/app/AppButton'
import type { StudyMode } from '@/modules/cards/cards.schema'
import { useTranslations } from 'next-intl'

const TITLES = { ahead: 'keep-reviewing', again: 'review-again', unseen: 'learn-title' } as const

interface StudyMoreHeaderProps {
  mode: Exclude<StudyMode, 'due'>
  reviewed: number
  size: number
  isPending: boolean
  onStop: () => void
}

/** Replaces the due bar while studying more. Only learning unseen cards has a number to reach. */
export default function StudyMoreHeader({ mode, reviewed, size, isPending, onStop }: StudyMoreHeaderProps) {
  const t = useTranslations('study')
  return (
    <div className="flex flex-col gap-1.5">
      {mode === 'unseen' && (
        <div className="h-1.5 overflow-hidden rounded-full bg-default">
          <div
            className="h-full rounded-full bg-progress transition-[width]"
            style={{ width: `${reviewed / size * 100}%` }}
          />
        </div>
      )}
      <div className="flex items-center gap-3 text-xs text-muted">
        <span className="flex-1">{t(TITLES[mode])}</span>
        {mode === 'unseen' && <span className="tabular-nums">{t('batch-progress', { count: reviewed, total: size })}</span>}
        <AppButton size="sm" variant="ghost" isDisabled={isPending} onPress={onStop}>{t('stop')}</AppButton>
      </div>
    </div>
  )
}
