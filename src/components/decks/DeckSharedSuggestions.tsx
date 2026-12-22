'use client'

import AppButton from '@/components/app/AppButton'
import RubyText from '@/components/app/RubyText'
import { showFailToast, showSuccessToast } from '@/lib/ui'
import {
  acceptSharedSuggestionsAction,
  dismissSharedSuggestionsAction,
  getSharedFieldsAction,
  getSharedSuggestionsAction,
  setSharedSuggestionsAction,
} from '@/modules/shared-suggestions/shared-suggestions.action'
import {
  sharedAudioUrl,
  type SharedPreview,
  type SharedPreviewItem,
  type SharedScopeDTO,
} from '@/modules/shared-suggestions/shared-suggestions.schema'
import { Spinner, Switch } from '@heroui/react'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'

const scopeOf = (i: SharedPreviewItem): SharedScopeDTO =>
  ({ scope: 'entry', fact_id: i.fact_id, label: i.label, aspect: i.aspect })

function Recording({ deckId, item, side }: { deckId: string, item: SharedPreviewItem, side: 'before' | 'after' }) {
  const t = useTranslations('shared-suggestions')
  if (!item[side].audio) return <p className="text-muted">{t('no-recording')}</p>
  return <audio controls preload="none" className="h-8 w-full" src={sharedAudioUrl(deckId, item, side)} />
}

function Suggestion({ deckId, item, busy, onAct }: {
  deckId: string
  item: SharedPreviewItem
  busy: boolean
  onAct: (op: 'accept' | 'dismiss', scope: SharedScopeDTO) => void
}) {
  const t = useTranslations('shared-suggestions')
  const correct = item.kind === 'correct'
  return (
    <li className="flex flex-col gap-2 rounded-lg bg-default/50 p-2.5 text-sm">
      <p className="text-xs font-semibold text-accent">
        {`${t(`kind-${item.kind}`)} · ${item.label}`}
      </p>
      <p><RubyText text={item.preview || '—'} /></p>
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold text-muted">{t('before')}</p>
          {correct ? <p>{item.before.text || '—'}</p> : <Recording deckId={deckId} item={item} side="before" />}
        </div>
        <div>
          <p className="text-xs font-semibold text-accent">{t('after')}</p>
          {correct ? <p className="font-semibold">{item.after.text || '—'}</p> : <Recording deckId={deckId} item={item} side="after" />}
        </div>
      </div>
      {correct && !!item.translation?.length && (
        <p className="text-xs text-warning">{t('unsigns', { columns: item.translation.join(', ') })}</p>
      )}
      <p className="text-xs text-muted">{t('from', { signer: item.signer, deck: item.source_deck_name })}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <AppButton size="sm" variant="secondary" isDisabled={busy} onPress={() => onAct('dismiss', scopeOf(item))}>
          {t('dismiss')}
        </AppButton>
        <AppButton size="sm" isDisabled={busy} onPress={() => onAct('accept', scopeOf(item))}>{t('accept')}</AppButton>
      </div>
    </li>
  )
}

/**
 * Suggestions from trusted signers for the deck's own cards: a verified recording or corrected text that
 * matches a card. Entries are accepted or dismissed one by one, or all at once.
 */
export default function DeckSharedSuggestions({ deckId }: { deckId: string }) {
  const t = useTranslations('shared-suggestions')
  const [page, setPage] = useState<SharedPreview | null>(null)
  const [enabled, setEnabled] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [fields, list] = await Promise.all([getSharedFieldsAction(deckId), getSharedSuggestionsAction(deckId)])
    if (!fields.success || !list.success || !list.data) {
      // An empty string means no message; the fallback is picked at render.
      setError(String((!fields.success ? fields.error : list.error) ?? ''))
      return
    }
    setError(null)
    setEnabled(Boolean(fields.data))
    setPage(list.data)
  }, [deckId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the first load of the sheet
    void load()
  }, [load])

  const loadMore = async () => {
    if (!page?.next_cursor) return
    setBusy(true)
    const res = await getSharedSuggestionsAction(deckId, page.next_cursor)
    setBusy(false)
    if (!res.success || !res.data) {
      showFailToast(String(res.error ?? '') || t('load-failed'))
      return
    }
    const seen = new Set(page.items.map((i) => `${i.fact_id}:${i.label}:${i.aspect}`))
    const fresh = res.data.items.filter((i) => !seen.has(`${i.fact_id}:${i.label}:${i.aspect}`))
    setPage({ ...res.data, items: [...page.items, ...fresh] })
  }

  const act = async (op: 'accept' | 'dismiss', scope: SharedScopeDTO) => {
    setBusy(true)
    const res = op === 'accept'
      ? await acceptSharedSuggestionsAction(deckId, scope)
      : await dismissSharedSuggestionsAction(deckId, scope)
    if (!res.success) {
      setBusy(false)
      showFailToast(String(res.error ?? '') || t('operation-failed'))
      return
    }
    if (op === 'accept') {
      const out = res.data as Exclude<typeof res.data, number | undefined>
      if (out.failed.length) showFailToast(t('accept-failed', { count: out.failed.length }))
      else if (out.refreshed.length) showFailToast(t('accept-refreshed', { count: out.refreshed.length }))
      else showSuccessToast(t('accepted', { count: out.accepted.length }))
    } else {
      showSuccessToast(t('dismissed'))
    }
    await load()
    setBusy(false)
  }

  const toggle = async (on: boolean) => {
    setBusy(true)
    const res = await setSharedSuggestionsAction(deckId, on)
    setBusy(false)
    if (!res.success) {
      showFailToast(String(res.error ?? '') || t('operation-failed'))
      return
    }
    setEnabled(Boolean(res.data))
    if (res.data) await load()
  }

  if (error !== null) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-sm">
        <p className="text-danger">{error || t('load-failed')}</p>
        <AppButton size="sm" variant="secondary" onPress={() => { setError(null); void load() }}>{t('retry')}</AppButton>
      </div>
    )
  }
  if (!page) return <div className="flex justify-center py-10"><Spinner /></div>

  return (
    <div className="flex flex-col gap-3">
      <Switch isSelected={enabled} isDisabled={busy} onChange={toggle}>
        <Switch.Control><Switch.Thumb /></Switch.Control>
        <Switch.Content>{t('enable')}</Switch.Content>
      </Switch>
      {enabled && (
        <>
          <p className="text-xs text-muted">
            {t('summary', { ...page.summary })}
          </p>
          {page.items.length === 0
            ? <p className="py-6 text-center text-sm text-muted">{t('empty')}</p>
            : (
              <>
                <div className="flex justify-end gap-2">
                  <AppButton size="sm" variant="secondary" isDisabled={busy} onPress={() => act('dismiss', { scope: 'all' })}>
                    {t('dismiss-all')}
                  </AppButton>
                  <AppButton size="sm" isDisabled={busy} onPress={() => act('accept', { scope: 'all' })}>
                    {t('accept-all', { count: page.summary.open })}
                  </AppButton>
                </div>
                <ul className="flex flex-col gap-2">
                  {page.items.map((item) => (
                    <Suggestion
                      key={`${item.fact_id}:${item.label}:${item.aspect}`}
                      deckId={deckId}
                      item={item}
                      busy={busy}
                      onAct={act}
                    />
                  ))}
                </ul>
                {page.next_cursor && (
                  <AppButton variant="secondary" isDisabled={busy} onPress={loadMore}>{t('load-more')}</AppButton>
                )}
              </>
            )}
        </>
      )}
    </div>
  )
}
