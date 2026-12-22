'use client'

import { FIELD_TAG_LANGUAGES, languageLabel, TOP_FIELD_TAG_COUNT } from '@/components/decks/fieldTagLanguages'
import { Popover } from '@heroui/react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'

/** What the server accepts for a column tag. */
const TAG_PATTERN = /^[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?$/

/** A column's match tag, shown beside its name and picked by language. Posts as `field_tags`. */
export default function FieldTagPicker({ defaultValue = '' }: { defaultValue?: string }) {
  const t = useTranslations('deck-form')
  const locale = useLocale()
  const [tag, setTag] = useState(defaultValue)
  const [query, setQuery] = useState('')
  const [isOpen, setOpen] = useState(false)

  const q = query.trim().toLowerCase()
  const shown = q
    ? FIELD_TAG_LANGUAGES.filter((l) => l.some((s) => s.toLowerCase().includes(q)))
    : FIELD_TAG_LANGUAGES.slice(0, TOP_FIELD_TAG_COUNT)
  // A tag beyond the first few stays visible and selected.
  const extra = !q && tag && !shown.some(([code]) => code === tag) ? tag : ''
  const valid = TAG_PATTERN.test(q)
  // A language's own name is not a tag: its listed row already covers it.
  const isListed = FIELD_TAG_LANGUAGES.some((l) => l.some((s) => s.toLowerCase() === q))
  const extraLanguage = FIELD_TAG_LANGUAGES.find(([code]) => code === extra)

  const pick = (next: string) => {
    setTag(next)
    setQuery('')
    setOpen(false)
  }

  const option = (code: string, label: string) => (
    <button
      key={code}
      type="button"
      aria-pressed={tag === code}
      className="rounded-lg px-2 py-1.5 text-left text-sm hover:bg-default aria-pressed:font-semibold"
      onClick={() => pick(code)}
    >
      {label}
    </button>
  )

  return (
    <>
      <input type="hidden" name="field_tags" data-testid="field_tags" value={tag} readOnly />
      <Popover isOpen={isOpen} onOpenChange={setOpen}>
        <Popover.Trigger aria-label={`${t('field-tags')}: ${tag || t('tag-add')}`} className="shrink-0 rounded-full bg-default px-3 py-1.5 text-sm">
          {tag || t('tag-add')}
        </Popover.Trigger>
        <Popover.Content>
          <Popover.Dialog className="flex w-64 flex-col gap-2 p-3">
            <p className="text-xs text-muted">{t('tag-help')}</p>
            <input
              type="search"
              aria-label={t('tag-search')}
              placeholder={t('tag-search')}
              maxLength={32}
              className="rounded-lg bg-default px-2 py-1.5 text-sm"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="flex max-h-64 flex-col overflow-y-auto">
              {!q && option('', t('tag-none'))}
              {extra && option(extra, extraLanguage ? languageLabel(extraLanguage, locale) : extra)}
              {shown.map((l) => option(l[0], languageLabel(l, locale)))}
              {/* Anything the list does not hold can still be typed. */}
              {valid && !isListed && option(q, t('tag-use', { tag: q }))}
              {shown.length === 0 && !valid && <p className="p-2 text-xs text-muted">{t('tag-invalid')}</p>}
            </div>
          </Popover.Dialog>
        </Popover.Content>
      </Popover>
    </>
  )
}
