'use client'

import AppButton from '@/components/app/AppButton'
import StudyIntervalSlider from '@/components/study/StudyIntervalSlider'
import { type IntervalRange, intervalToUnit } from '@/modules/cards/cards.schema'
import { useFormatter, useTranslations } from 'next-intl'

interface StudyAnswerControlsProps {
  revealed: boolean
  range: IntervalRange
  interval: number
  onIntervalChange: (seconds: number) => void
  isPending: boolean
  onShowAnswer: () => void
  onNext: (seconds: number) => void
}

/** Show answer on the front; on the back, tapping the interval scale submits and moves to the next card. */
export default function StudyAnswerControls({
  revealed, range, interval, onIntervalChange, isPending, onShowAnswer, onNext,
}: StudyAnswerControlsProps) {
  const t = useTranslations('study')
  const formatter = useFormatter()
  const format = (seconds: number) => {
    const { value, unit } = intervalToUnit(seconds)
    return formatter.number(value, { style: 'unit', unit, unitDisplay: 'short' })
  }
  if (!revealed) {
    return (
      <AppButton className="self-center" onPress={onShowAnswer} isDisabled={isPending}>{t('show-answer')}</AppButton>
    )
  }
  return (
    <StudyIntervalSlider
      range={range}
      value={interval}
      onChange={onIntervalChange}
      onCommit={onNext}
      isDisabled={isPending}
      format={format}
    />
  )
}
