'use client'
import AppTooltip from '@/components/app/AppTooltip'
import { BadgeCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'

/** Marks a shared deck whose author human-verified every text and audio field. */
export default function QaVerifiedBadge({ className = 'size-4' }: { className?: string }) {
  const t = useTranslations('deck-sharing')
  return (
    <AppTooltip
      content={(
        <div className="text-xs">
          <p className="font-semibold">{t('qa-verified')}</p>
          <p>{t('qa-verified-explain')}</p>
        </div>
      )}
    >
      <BadgeCheck role="img" aria-label={t('qa-verified')} className={`${className} shrink-0 text-accent`} />
    </AppTooltip>
  )
}
