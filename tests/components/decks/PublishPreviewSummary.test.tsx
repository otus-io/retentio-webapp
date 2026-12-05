import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => values ? `${key}:${JSON.stringify(values)}` : key,
}))

import PublishPreviewSummary from '@/components/decks/PublishPreviewSummary'
import type { PublishPreview } from '@/modules/deck-sharing/deck-sharing.schema'

const empty: PublishPreview = {
  published_version: 2,
  has_unpublished_changes: false,
  facts: { added: 0, edited: 0, removed: 0 },
  media: { added: 0, updated: 0, deleted: 0 },
  tags: { deck: { added: 0, removed: 0 }, facts: { added: 0, removed: 0, facts_changed: 0 } },
  card_templates_changed: 0,
  meta_changed: false,
}

describe('PublishPreviewSummary', () => {
  it('says when nothing changed', () => {
    render(<PublishPreviewSummary preview={empty} />)
    expect(screen.getByText('preview-no-changes')).toBeTruthy()
  })

  it('summarizes unpublished changes', () => {
    render(
      <PublishPreviewSummary
        preview={{
          ...empty,
          has_unpublished_changes: true,
          facts: { added: 1, edited: 2, removed: 0 },
          tags: { deck: { added: 1, removed: 0 }, facts: { added: 2, removed: 0, facts_changed: 1 } },
          card_templates_changed: 1,
          meta_changed: true,
        }}
      />,
    )
    expect(screen.getByText('preview-has-changes')).toBeTruthy()
    expect(screen.getByText('preview-facts:{"added":1,"edited":2,"removed":0}')).toBeTruthy()
    expect(screen.queryByText(/preview-media/)).toBeNull()
    expect(screen.getByText('preview-tags:{"count":3}')).toBeTruthy()
    expect(screen.getByText('preview-templates:{"count":1}')).toBeTruthy()
    expect(screen.getByText('preview-meta')).toBeTruthy()
  })

  it('lists media changes alone', () => {
    const preview = { ...empty, has_unpublished_changes: true, media: { added: 0, updated: 1, deleted: 0 } }
    render(<PublishPreviewSummary preview={preview} />)
    expect(screen.getByText('preview-media:{"added":0,"edited":1,"removed":0}')).toBeTruthy()
    expect(screen.queryByText(/preview-tags|preview-templates|preview-meta/)).toBeNull()
  })
})
