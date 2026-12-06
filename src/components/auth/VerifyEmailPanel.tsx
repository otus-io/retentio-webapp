'use client'

import { Card, buttonVariants } from '@heroui/react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState, useTransition } from 'react'
import {
  LOGIN_PATH,
  ANDROID_INSTALL_PATH,
  TESTFLIGHT_JOIN_URL,
  VERIFY_EMAIL_PATH,
} from '@/config'
import { verifyEmailAction } from '@/modules/auth/auth.action'
import AppButton from '@/components/app/AppButton'
import AppError from '@/components/app/AppError'
import AppLink from '@/components/app/AppLink'
import OpenInAppButton from '@/components/app/OpenInAppButton'

type Status = 'pending' | 'success' | 'error'

function clearTokenFromUrl() {
  window.history.replaceState(null, '', VERIFY_EMAIL_PATH)
}

export default function VerifyEmailPanel({
  token,
  initialStatus,
  initialError,
}: {
  token: string
  initialStatus: Status
  initialError: string | null
}) {
  const t = useTranslations('auth')
  const [status, setStatus] = useState<Status>(initialStatus)
  const [error, setError] = useState<string | null>(initialError)
  const [linkUsed, setLinkUsed] = useState(false)
  const [isPending, startTransition] = useTransition()
  const ranRef = useRef(false)

  const hasToken = token.length > 0

  useEffect(() => {
    if (!hasToken || initialStatus !== 'pending' || ranRef.current) return
    ranRef.current = true
    let cancelled = false
    void verifyEmailAction(token).then((res) => {
      if (cancelled) return
      if (res.success) {
        setStatus('success')
        clearTokenFromUrl()
        return
      }
      setStatus('error')
      setLinkUsed(Boolean(res.linkUsed))
      setError(res.error ?? t('verifyEmailFailed'))
    })
    return () => {
      cancelled = true
    }
  }, [hasToken, initialStatus, t, token])

  function handleRetry() {
    startTransition(async () => {
      setError(null)
      setStatus('pending')
      const res = await verifyEmailAction(token)
      if (res.success) {
        setStatus('success')
        clearTokenFromUrl()
        return
      }
      setStatus('error')
      setLinkUsed(Boolean(res.linkUsed))
      setError(res.error ?? t('verifyEmailFailed'))
    })
  }

  return (
    <div className="flex-1 sm:min-h-[calc(100vh-270px)] pt-8 max-w-content w-full px-2 sm:px-4 md:px-6 mx-auto box-border space-y-2">
      <div className="max-w-lg mx-auto space-y-4 py-8 px-2 sm:p-0">
        <Card>
          <Card.Header>
            <Card.Title>{t('verifyEmailTitle')}</Card.Title>
            <Card.Description>{t('verifyEmailDescription')}</Card.Description>
          </Card.Header>
          <Card.Content>
            <div className="space-y-4">
              {status === 'pending' && (
                <p className="text-sm text-default-500">{t('verifyEmailPending')}</p>
              )}
              {status === 'success' && (
                <p className="text-sm text-default-500">{t('verifyEmailSuccess')}</p>
              )}
              {status === 'error' && error && <AppError error={error} />}
              {status === 'error' && hasToken && !linkUsed && (
                <AppButton
                  className="w-full"
                  type="button"
                  size="lg"
                  isPending={isPending}
                  onPress={handleRetry}
                >
                  {t('verifyEmailRetry')}
                </AppButton>
              )}
              <p className="text-sm text-center text-default-500">
                <AppLink className="text-sm" isActive href={LOGIN_PATH}>
                  {t('goLogin')}
                </AppLink>
              </p>
              {status === 'success' && (
                <div className="space-y-2 border-t border-border/60 pt-4" data-testid="verify-email-app-options">
                  <p className="text-sm text-default-500">{t('verifyEmailOpenAppHint')}</p>
                  <OpenInAppButton path={LOGIN_PATH} size="sm" variant="outline" fullWidth>
                    {t('verifyEmailOpenAppLogin')}
                  </OpenInAppButton>
                  <div className="flex gap-2">
                    <a
                      href={TESTFLIGHT_JOIN_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ size: 'sm', fullWidth: true, variant: 'ghost' })}
                    >
                      {t('verifyEmailGetIos')}
                    </a>
                    <a
                      href={ANDROID_INSTALL_PATH}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ size: 'sm', fullWidth: true, variant: 'ghost' })}
                    >
                      {t('verifyEmailGetAndroid')}
                    </a>
                  </div>
                </div>
              )}
            </div>
          </Card.Content>
        </Card>
      </div>
    </div>
  )
}
