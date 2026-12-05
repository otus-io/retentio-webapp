'use client'

import { Alert, Card, Form, Modal } from '@heroui/react'
import { CheckCircle2, Clock3, Globe2, Upload } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useActionState, useEffect, useState, useTransition } from 'react'
import AppButton from '@/components/app/AppButton'
import AppError from '@/components/app/AppError'
import { showSuccessToast } from '@/lib/ui'
import { publishDeckAction } from '@/modules/deck-sharing/deck-sharing.action'
import type { PublishPreview } from '@/modules/deck-sharing/deck-sharing.schema'
import type { Deck } from '@/modules/decks/decks.schema'

interface DeckPublishPanelProps {
  deck: Deck
  preview?: PublishPreview | null
}

export default function DeckPublishPanel({ deck, preview }: DeckPublishPanelProps) {
  const t = useTranslations('deck-sharing')
  const format = useFormatter()
  const [isOpen, setIsOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const isPublished = deck.published_version > 0
  const noChanges = isPublished && preview?.has_unpublished_changes === false
  const updatedAt = format.dateTime(new Date(deck.updated_at), {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  // A republish takes the next version automatically, as on mobile.
  const republish = () => {
    const formData = new FormData()
    formData.set('version', String(deck.published_version + 1))
    setError(null)
    startTransition(async () => {
      const res = await publishDeckAction({ deckId: deck.id, currentVersion: deck.published_version }, null, formData)
      if (!res?.success) {
        setError(String(res?.error ?? ''))
        return
      }
      showSuccessToast(t('publish-success'))
    })
  }

  return (
    <Card className="border-border/50" variant="default">
      <Card.Header>
        <div className="flex w-full items-center justify-between gap-4">
          <div className="flex min-w-0 gap-3 items-center">
            <div className="mt-0.5 rounded-full bg-accent/10 p-2 text-accent">
              {isPublished
                ? <CheckCircle2 className="size-4" />
                : <Globe2 className="size-4" />}
            </div>
            <div className="min-w-0">
              <Card.Title>{isPublished ? t('public-title') : t('publish-title')}</Card.Title>
              <Card.Description className="mt-1">
                {isPublished ? t('public-description') : t('publish-description')}
              </Card.Description>
            </div>
          </div>
          <AppButton
            icon={<Upload className="size-4" />}
            onPress={isPublished ? republish : () => setIsOpen(true)}
            isDisabled={noChanges}
            isPending={isPending}
            variant={isPublished ? 'secondary' : 'primary'}
          >
            {isPublished ? t('republish') : t('publish')}
          </AppButton>
        </div>
      </Card.Header>
      {isPublished && (
        <Card.Content className="pt-0">
          <div className="flex text-foreground/80 flex-wrap gap-x-6 gap-y-2 border-t border-border/50 pt-4 text-sm">
            <div className="flex items-center gap-2">
              <Globe2 className="size-4 text-muted-foreground" />
              <span className="text-muted-foreground">{t('current-version-label')}</span>
              <span className="font-semibold tabular-nums text-foreground">
                v{deck.published_version}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Clock3 className="size-4 text-muted-foreground" />
              <span className="text-muted-foreground">{t('updated-at')}</span>
              <span className="font-medium text-foreground">{updatedAt}</span>
            </div>
          </div>
          {preview && <PublishPreviewSummary preview={preview} />}
          <AppError error={error} />
        </Card.Content>
      )}
      {!isPublished && (
        <PublishDeckModal key={Number(isOpen)} deckId={deck.id} isOpen={isOpen} setIsOpen={setIsOpen} />
      )}
    </Card>
  )
}

export function PublishPreviewSummary({ preview }: { preview: PublishPreview }) {
  const t = useTranslations('deck-sharing')
  if (!preview.has_unpublished_changes) {
    return <p className="mt-3 text-sm text-muted">{t('preview-no-changes')}</p>
  }
  const rows = [
    ['preview-facts', preview.facts.added, preview.facts.edited, preview.facts.removed],
    ['preview-media', preview.media.added, preview.media.updated, preview.media.deleted],
  ] as const
  const tagChanges = preview.tags.deck.added + preview.tags.deck.removed
    + preview.tags.facts.added + preview.tags.facts.removed
  return (
    <div className="mt-3 rounded-lg bg-warning/10 p-3 text-sm">
      <p className="font-medium text-warning">{t('preview-has-changes')}</p>
      <ul className="mt-1 list-inside list-disc text-foreground/80">
        {rows.map(([key, added, edited, removed]) => (added + edited + removed > 0) && (
          <li key={key}>{t(key, { added, edited, removed })}</li>
        ))}
        {tagChanges > 0 && <li>{t('preview-tags', { count: tagChanges })}</li>}
        {preview.card_templates_changed > 0 && (
          <li>{t('preview-templates', { count: preview.card_templates_changed })}</li>
        )}
        {preview.meta_changed && <li>{t('preview-meta')}</li>}
      </ul>
    </div>
  )
}

interface PublishDeckModalProps {
  deckId: string
  isOpen: boolean
  setIsOpen: (isOpen: boolean) => void
}

/** Confirms the first publish, which cannot be undone. */
function PublishDeckModal({ deckId, isOpen, setIsOpen }: PublishDeckModalProps) {
  const t = useTranslations('deck-sharing')
  const actionHandler = publishDeckAction.bind(null, { deckId, currentVersion: 0 })
  const [state, action, isPending] = useActionState(actionHandler, {})

  useEffect(() => {
    if (!state?.success) return
    showSuccessToast(t('publish-success'))
    setIsOpen(false)
  }, [setIsOpen, state?.success, t])

  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      shouldCloseOnInteractOutside={() => !isPending}
    >
      <Modal.Container>
        <Modal.Dialog className="sm:max-w-lg">
          <Modal.CloseTrigger isDisabled={isPending} />
          <Modal.Header>
            <Modal.Heading>{t('publish-confirm-title')}</Modal.Heading>
          </Modal.Header>
          <Form action={action}>
            <Modal.Body className="space-y-4 px-2 py-4">
              <Alert status="warning" className="p-0! border-0! shadow-none">
                <Alert.Content>
                  <Alert.Title>{t('irreversible-title')}</Alert.Title>
                  <Alert.Description className="text-sm">{t('irreversible-description')}</Alert.Description>
                </Alert.Content>
              </Alert>
              <AppError error={state?.error} />
            </Modal.Body>
            <Modal.Footer>
              <AppButton slot="close" variant="secondary" isDisabled={isPending}>
                {t('cancel')}
              </AppButton>
              <AppButton type="submit" isPending={isPending}>
                {t('publish')}
              </AppButton>
            </Modal.Footer>
          </Form>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  )
}
