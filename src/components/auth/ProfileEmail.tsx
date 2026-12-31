'use client'

import { useOverlayState } from '@heroui/react'
import { BadgeCheck, SquarePen } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import ChangeEmailModal from '@/components/auth/ChangeEmailModal'

/** The address under the profile name; clicking it changes it. */
export default function ProfileEmail({ email, isVerified }: { email: string, isVerified?: boolean }) {
  const t = useTranslations()
  const changeEmail = useOverlayState()
  // A fresh key per opening remounts the modal, dropping the previous attempt's errors.
  const [session, setSession] = useState(0)

  return (
    <>
      <button
        type="button"
        title={t('auth.changeEmail')}
        className="flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-1 text-sm text-muted hover:bg-default/40"
        onClick={() => { setSession((n) => n + 1); changeEmail.open() }}
      >
        {email}
        {isVerified && (
          <BadgeCheck className="size-4 text-accent shrink-0" role="img" aria-label={t('profile.emailVerified')}>
            <title>{t('profile.emailVerified')}</title>
          </BadgeCheck>
        )}
        <SquarePen className="ml-1 size-4 shrink-0 opacity-60" aria-hidden />
        <span className="sr-only">{t('auth.changeEmail')}</span>
      </button>
      <ChangeEmailModal key={session} {...changeEmail} currentEmail={email} />
    </>
  )
}
