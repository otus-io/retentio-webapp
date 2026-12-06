'use client'

import { useTranslations } from 'next-intl'
import type { PublishPreview } from '@/modules/deck-sharing/deck-sharing.schema'

export default function PublishPreviewSummary({ preview }: { preview: PublishPreview }) {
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
