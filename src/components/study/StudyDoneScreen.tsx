'use client'

import AppButton from '@/components/app/AppButton'
import { AppButtonLink } from '@/components/app/AppButtonLink'
import StudyConfetti from '@/components/study/StudyConfetti'
import StudyCountSlider from '@/components/study/StudyCountSlider'
import { countdownToUnit, type StudyMore } from '@/modules/cards/cards.schema'
import { Card } from '@heroui/react'
import { ChevronRight, CircleCheckBig } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

const DEFAULT_LEARN_COUNT = 10

export interface StudyDone {
  more: StudyMore
  /** When the next card falls due, in this device's time (ms) */
  nextDueAt: number
  /** A card fell due while this screen was open */
  isCardDue: boolean
  isCelebrated: boolean
}

interface StudyDoneScreenProps {
  done: StudyDone
  /** Name of the tag being studied, otherwise of the deck */
  name: string
  /** Unseen cards the deck introduces per day: the most to learn at once */
  rate: number
  hasTag: boolean
  onContinue: () => void
  onReview: (mode: 'ahead' | 'again') => void
  onLearn: (count: number) => void
  onChooseTag: () => void
  onStudyDeck: () => void
}

/** Shown when no card is due: what the user can study next. */
export default function StudyDoneScreen({
  done, name, rate, hasTag, onContinue, onReview, onLearn, onChooseTag, onStudyDeck,
}: StudyDoneScreenProps) {
  const t = useTranslations('study')
  const formatter = useFormatter()
  const { more, nextDueAt, isCardDue, isCelebrated } = done
  const [now, setNow] = useState(() => Date.now())
  const [count, setCount] = useState(DEFAULT_LEARN_COUNT)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const secondsLeft = Math.max(0, Math.ceil((nextDueAt - now) / 1000))
  const countdown = countdownToUnit(secondsLeft)
  const maxLearn = Math.min(rate, more.unseen)
  const learnCount = Math.min(count, maxLearn)
  const reviewMode = more.ahead > 0 ? 'ahead' : more.seen > 0 ? 'again' : null
  let rest: string | null = null
  if (hasTag && more.deck_due > 0) rest = t('rest-due', { count: more.deck_due })
  else if (hasTag && more.unseen === 0 && more.deck_unseen > 0) rest = t('rest-unseen', { count: more.deck_unseen })

  return (
    <Card className="relative items-center gap-4 px-6 py-10 text-center">
      <CircleCheckBig className="size-12 text-accent" />
      <h2 className="text-xl font-semibold">{t('done-title', { name })}</h2>
      {isCelebrated && <p role="status" className="font-medium">{t('done-goal')}</p>}
      {more.unseen === 0 && <p className="font-medium">{t('done-all-seen', { name })}</p>}
      {/* The counts are out of date once a card is due. */}
      {isCardDue || secondsLeft === 0
        ? <AppButton onPress={onContinue}>{t('continue')}</AppButton>
        : (
          <div className="flex w-full max-w-md flex-col items-stretch gap-3">
            <p className="text-sm text-muted">
              {t('done-next-card', {
                duration: formatter.number(countdown.value, {
                  style: 'unit', unit: countdown.unit, unitDisplay: 'short',
                }),
              })}
            </p>
            {reviewMode && (
              <AppButton fullWidth onPress={() => onReview(reviewMode)}>
                {t(reviewMode === 'ahead' ? 'keep-reviewing' : 'review-again')}
              </AppButton>
            )}
            {maxLearn > 0 && (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-border p-4">
                {maxLearn > 1 && (
                  <>
                    <span aria-hidden className="font-medium">{t('learn-title')}</span>
                    <span aria-hidden className="text-3xl font-bold text-accent tabular-nums">{learnCount}</span>
                    <StudyCountSlider
                      label={t('learn-title')}
                      valueText={t('batch-progress', { count: learnCount, total: maxLearn })}
                      value={learnCount}
                      min={1}
                      max={maxLearn}
                      onChange={setCount}
                      ends={[1, maxLearn]}
                    />
                    <p className="text-sm text-muted">{t('learn-note')}</p>
                  </>
                )}
                <AppButton
                  fullWidth
                  variant={reviewMode ? 'secondary' : 'primary'}
                  onPress={() => onLearn(learnCount)}
                >
                  {t('learn-button', { count: learnCount })}
                </AppButton>
              </div>
            )}
            {hasTag && (
              <AppButton fullWidth variant="secondary" onPress={onChooseTag}>{t('choose-tag')}</AppButton>
            )}
            <AppButtonLink href="/decks" fullWidth variant="ghost">{t('finish')}</AppButtonLink>
            {rest && (
              <AppButton fullWidth variant="ghost" onPress={onStudyDeck}>
                {rest}
                <ChevronRight className="size-4" />
              </AppButton>
            )}
          </div>
        )}
      {isCelebrated && <StudyConfetti />}
    </Card>
  )
}
