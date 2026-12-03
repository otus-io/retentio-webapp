'use client'
import AppButton from '@/components/app/AppButton'
import type { DeckCatalogItem } from '@/modules/deck-sharing/deck-sharing.schema'
import { userLabel } from '@/utils/string'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

/** Contribution kinds in display order, as the API names them. */
const KINDS = [
  'new_clips', 'replaced_clips', 'text_edits', 'new_facts', 'qa_reviews', 'qa_facts', 'reports', 'other',
] as const
const COLLAPSED = 3

/** Credits importers whose contributions the author accepted, with what each contributed. */
export default function CatalogContributors({ deck }: { deck: DeckCatalogItem }) {
  const t = useTranslations('deck-sharing')
  const [expanded, setExpanded] = useState(false)
  const names = deck.contributors ?? []
  const shown = expanded ? names : names.slice(0, COLLAPSED)
  const unlisted = (deck.contributor_count ?? 0) - names.length

  const kindsLine = (name: string) => {
    const counts = deck.contributor_counts?.[name] ?? {}
    return KINDS.filter((kind) => counts[kind]).map((kind) => `${t(`kinds.${kind}`)} ${counts[kind]}`).join(' · ')
  }

  return (
    <div className="space-y-1.5">
      {shown.map((name) => {
        const kinds = kindsLine(name)
        return (
          <p key={name} className="text-sm">
            <span className="font-semibold">{userLabel(name, deck.contributor_display_names?.[name])}</span>
            {kinds && <span className="ml-2 text-xs text-muted">{kinds}</span>}
          </p>
        )
      })}
      {shown.length === names.length && unlisted > 0 && (
        <p className="text-xs text-muted">{t('contributors-others', { count: unlisted })}</p>
      )}
      {!expanded && names.length > COLLAPSED && (
        <AppButton size="sm" variant="ghost" onPress={() => setExpanded(true)}>
          {t('contributors-show-all')}
        </AppButton>
      )}
    </div>
  )
}
