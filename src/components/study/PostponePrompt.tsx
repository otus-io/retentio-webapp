'use client'

import AppButton from '@/components/app/AppButton'
import StudyCountSlider from '@/components/study/StudyCountSlider'
import {
  postponeDaysAway,
  postponeDue,
  type PostponePreview,
  postponeStart,
  postponeStops,
} from '@/modules/cards/postpone'
import { Card } from '@heroui/react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

interface PostponePromptProps {
  preview: PostponePreview
  /** Name of the active tag filter, which the postpone ignores */
  tagName?: string
  isPending: boolean
  onApply: (steps: number) => void
  /** Called when every card stays due */
  onDecline: () => void
}

/**
 * Shown in place of the first card after a break or with a large backlog. The slider picks how many cards stay due
 * today, from the fewest (most time skipped) to all of them, as in the mobile app.
 */
export default function PostponePrompt({ preview, tagName, isPending, onApply, onDecline }: PostponePromptProps) {
  const t = useTranslations('study')
  const { options } = preview
  const stops = postponeStops(preview)
  const [position, setPosition] = useState(() => postponeStart(preview, stops))
  const steps = stops[position]
  const option = options[steps]
  const due = postponeDue(option)
  const allDue = postponeDue(options[0])
  const days = postponeDaysAway(preview)
  return (
    <Card className="items-center gap-4 px-6 py-10 text-center">
      <p className="text-lg text-muted">
        {days === null ? t('postpone-backlog', { count: allDue }) : t('postpone-summary', { days, count: allDue })}
      </p>
      <h2 className="text-lg font-semibold">{t('postpone-heading')}</h2>
      <div className="flex w-full max-w-md flex-col items-center gap-1 rounded-2xl border border-border p-4">
        <span aria-hidden data-testid="postpone-due" className="text-4xl font-bold text-accent tabular-nums">{due}</span>
        {options[0].due_new > 0 && (
          <span className="text-sm text-muted">
            {t('postpone-split', { reviews: option.due_reviews, unseen: option.due_new })}
          </span>
        )}
        <StudyCountSlider
          label={t('postpone-slider')}
          valueText={t('postpone-due', { count: due })}
          value={position}
          min={0}
          max={stops.length - 1}
          onChange={setPosition}
          isDisabled={isPending}
          ends={[postponeDue(options[stops[0]]), allDue]}
        />
      </div>
      <p>{t('postpone-encouragement')}</p>
      {tagName && <p className="text-sm text-muted">{t('postpone-whole-deck', { tag: tagName })}</p>}
      <AppButton isPending={isPending} onPress={() => (steps === 0 ? onDecline() : onApply(steps))}>
        {t('postpone-apply', { count: due })}
      </AppButton>
    </Card>
  )
}
