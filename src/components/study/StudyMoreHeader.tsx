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

/**
 * Replaces the due bar while studying more. Learning unseen cards has a number to reach; reviewing again says how
 * many of the seen cards came up, as they keep repeating.
 */
export default function StudyMoreHeader({ mode, reviewed, size, isPending, onStop }: StudyMoreHeaderProps) {
  const t = useTranslations('study')
  const hasSeenAll = mode === 'again' && size > 0 && reviewed >= size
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
        <span className="flex-1">
          {hasSeenAll ? t('review-again-all', { count: size }) : t(TITLES[mode])}
        </span>
        {mode === 'unseen' && <span className="tabular-nums">{t('batch-progress', { count: reviewed, total: size })}</span>}
        {mode === 'again' && !hasSeenAll && (
          <span className="text-right tabular-nums">{t('review-again-progress', { count: reviewed, total: size })}</span>
        )}
        <AppButton size="sm" variant="ghost" isDisabled={isPending} onPress={onStop}>{t('stop')}</AppButton>
      </div>
    </div>
  )
}
