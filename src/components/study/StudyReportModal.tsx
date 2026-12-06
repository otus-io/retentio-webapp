'use client'

import AppButton from '@/components/app/AppButton'
import AppError from '@/components/app/AppError'
import AppTextarea from '@/components/app/AppTextarea'
import AppTooltip from '@/components/app/AppTooltip'
import { submitReportContributionAction } from '@/modules/contributions/contributions.action'
import { Modal } from '@heroui/react'
import clsx from 'clsx'
import { CircleHelp, CircleQuestionMark, FileText, MessageSquareWarning, Pencil, Send, Volume2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

type ReportKind = 'audio' | 'content' | 'other'

const KINDS = [
  { kind: 'audio', Icon: Volume2 },
  { kind: 'content', Icon: FileText },
  { kind: 'other', Icon: CircleHelp },
] as const

interface StudyReportModalProps {
  importDeckId: string
  factId: string
  isOpen: boolean
  setIsOpen: (isOpen: boolean) => void
  onSuccess: () => void
  /** Runs after the dialog closes when the user picks Fix it yourself instead of reporting. */
  onFixYourself: () => void
}

/** Importer report for the current fact (message-only contribution), laid out like the mobile app's sheet. */
export default function StudyReportModal(
  { importDeckId, factId, isOpen, setIsOpen, onSuccess, onFixYourself }: StudyReportModalProps,
) {
  const t = useTranslations('study')
  const tCommon = useTranslations('common')
  const [kind, setKind] = useState<ReportKind>('audio')
  const [details, setDetails] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const kindLabel = (k: ReportKind) => t(`report-kind-${k}`)

  const handleSubmit = () => {
    const trimmed = details.trim()
    if (kind === 'other' && !trimmed) {
      setError(t('report-details-required'))
      return
    }
    const message = kind === 'other' ? trimmed : trimmed ? `${kindLabel(kind)}: ${trimmed}` : kindLabel(kind)
    startTransition(async () => {
      const res = await submitReportContributionAction({ importDeckId, factId, data: { message } }, null, new FormData())
      if (!res?.success) {
        setError(String(res?.error ?? ''))
        return
      }
      setIsOpen(false)
      setDetails('')
      setError(null)
      onSuccess()
    })
  }

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={setIsOpen}>
      <Modal.Container>
        <Modal.Dialog className="sm:max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{t('report-issue')}</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-5 px-1 py-2">
            <div className="flex flex-col gap-2 rounded-xl bg-accent/10 p-3">
              <div className="flex items-start gap-2">
                <p className="flex-1 text-sm">{t('report-fix-yourself-hint')}</p>
                <AppTooltip content={<p className="max-w-xs">{t('contribute-help-message')}</p>}>
                  <button type="button" aria-label={t('contribute-help-title')} className="text-muted hover:text-accent">
                    <CircleQuestionMark className="size-4" />
                  </button>
                </AppTooltip>
              </div>
              <AppButton
                fullWidth
                isDisabled={isPending}
                icon={<Pencil className="size-4" />}
                onPress={() => {
                  setIsOpen(false)
                  onFixYourself()
                }}
              >
                {t('report-fix-yourself')}
              </AppButton>
            </div>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-accent/10 p-2.5 text-accent">
                <MessageSquareWarning className="size-5" />
              </div>
              <p className="font-semibold">{t('report-kind')}</p>
            </div>
            <div role="radiogroup" aria-label={t('report-kind')} className="grid grid-cols-3 gap-2">
              {KINDS.map(({ kind: k, Icon }) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kind === k}
                  disabled={isPending}
                  className={clsx(
                    'flex flex-col items-center gap-2 rounded-xl border px-2 py-3.5 text-sm transition-colors',
                    kind === k
                      ? 'border-accent bg-accent font-semibold text-accent-foreground'
                      : 'border-border text-muted hover:text-foreground',
                  )}
                  onClick={() => setKind(k)}
                >
                  <Icon className="size-5" />
                  {kindLabel(k)}
                </button>
              ))}
            </div>
            <AppTextarea
              label={t('report-details')}
              placeholder={kind === 'other' ? t('report-other-hint') : t('report-details-hint')}
              value={details}
              onChange={setDetails}
              maxLength={200}
            />
            <AppError error={error} />
          </Modal.Body>
          <Modal.Footer className="flex-col gap-2">
            <AppButton
              fullWidth
              variant="secondary"
              isPending={isPending}
              icon={<Send className="size-4" />}
              onPress={handleSubmit}
            >
              {tCommon('submit')}
            </AppButton>
            <AppButton fullWidth slot="close" variant="ghost" isDisabled={isPending}>{tCommon('cancel')}</AppButton>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  )
}
