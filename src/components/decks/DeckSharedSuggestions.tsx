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

function Recording({ deckId, item, side, rev }: {
  deckId: string
  item: SharedPreviewItem
  side: 'before' | 'after'
  rev: string
}) {
  const t = useTranslations('shared-suggestions')
  if (!item[side].audio) return <p className="text-muted">{t('no-recording')}</p>
  return <audio controls preload="none" className="h-8 w-full" src={sharedAudioUrl(deckId, item, side, rev)} />
}

function Suggestion({ deckId, item, busy, rev, onAct }: {
  deckId: string
  rev: string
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
          {correct ? <p>{item.before.text || '—'}</p> : <Recording deckId={deckId} item={item} side="before" rev={rev} />}
        </div>
        <div>
          <p className="text-xs font-semibold text-accent">{t('after')}</p>
          {correct ? <p className="font-semibold">{item.after.text || '—'}</p> : <Recording deckId={deckId} item={item} side="after" rev={rev} />}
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
  const [fieldsKnown, setFieldsKnown] = useState(false)
  const [rev, setRev] = useState('0')

  const load = useCallback(async () => {
    try {
      // The switch does not wait for the list, so it stays usable when the list fails.
      const fields = await getSharedFieldsAction(deckId)
      if (fields.success) {
        setEnabled(Boolean(fields.data))
        setFieldsKnown(true)
      }
      const list = await getSharedSuggestionsAction(deckId)
      if (!fields.success || !list.success || !list.data) {
        // An empty string means no message; the fallback is picked at render.
        setError(String((!fields.success ? fields.error : list.error) ?? ''))
        return
      }
      setError(null)
      setRev(String(Date.now()))
      setPage(list.data)
    } catch {
      setError('')
    }
  }, [deckId])

  useEffect(() => {
    void load()
  }, [load])

  /** Runs one request with the controls disabled, and always enables them again. */
  const withBusy = async (run: () => Promise<void>) => {
    setBusy(true)
    try {
      await run()
    } catch {
      showFailToast(t('operation-failed'))
    } finally {
      setBusy(false)
    }
  }

  const loadMore = () => withBusy(async () => {
    if (!page?.next_cursor) return
    const res = await getSharedSuggestionsAction(deckId, page.next_cursor)
    if (!res.success || !res.data) {
      showFailToast(String(res.error ?? '') || t('load-failed'))
      return
    }
    const seen = new Set(page.items.map((i) => `${i.fact_id}:${i.label}:${i.aspect}`))
    const fresh = res.data.items.filter((i) => !seen.has(`${i.fact_id}:${i.label}:${i.aspect}`))
    setPage({ ...res.data, items: [...page.items, ...fresh] })
  })

  const act = (op: 'accept' | 'dismiss', scope: SharedScopeDTO) => withBusy(async () => {
    const res = op === 'accept'
      ? await acceptSharedSuggestionsAction(deckId, scope)
      : await dismissSharedSuggestionsAction(deckId, scope)
    if (!res.success) {
      showFailToast(String(res.error ?? '') || t('operation-failed'))
      return
    }
    if (op === 'accept') {
      const out = res.data as Exclude<typeof res.data, number | undefined>
      // What was applied is reported even when other entries were not.
      if (out.accepted.length) showSuccessToast(t('accepted', { count: out.accepted.length }))
      if (out.failed.length) showFailToast(t('accept-failed', { count: out.failed.length }))
      if (out.refreshed.length) showFailToast(t('accept-refreshed', { count: out.refreshed.length }))
      if (out.withdrawn.length) showFailToast(t('accept-withdrawn', { count: out.withdrawn.length }))
      if ([out.accepted, out.failed, out.refreshed, out.withdrawn].every((list) => !list.length)) {
        showSuccessToast(t('accepted', { count: 0 }))
      }
    } else {
      showSuccessToast(t('dismissed', { count: res.data as number }))
    }
    await load()
  })

  const toggle = (on: boolean) => withBusy(async () => {
    const res = await setSharedSuggestionsAction(deckId, on)
    if (!res.success) {
      showFailToast(String(res.error ?? '') || t('operation-failed'))
      return
    }
    setEnabled(Boolean(res.data))
    if (res.data) await load()
  })

  const intake = fieldsKnown && (
    <Switch isSelected={enabled} isDisabled={busy} onChange={toggle}>
      <Switch.Control><Switch.Thumb /></Switch.Control>
      <Switch.Content>{t('enable')}</Switch.Content>
    </Switch>
  )

  if (error !== null) {
    return (
      <div className="flex flex-col gap-3 text-sm">
        {intake}
        <div className="flex flex-col items-center gap-2 py-6">
          <p className="text-danger">{error || t('load-failed')}</p>
          <AppButton size="sm" variant="secondary" onPress={() => { setError(null); void load() }}>{t('retry')}</AppButton>
        </div>
      </div>
    )
  }
  if (!page) {
    return (
      <div className="flex flex-col gap-3">
        {intake}
        <div className="flex justify-center py-10"><Spinner /></div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {intake}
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
                      rev={rev}
                      onAct={act}
                    />
                  ))}
                </ul>
              </>
            )}
          {/* A page can be empty while later ones are not (entries of untrusted signers are left out). */}
          {page.next_cursor && (
            <AppButton variant="secondary" isDisabled={busy} onPress={loadMore}>{t('load-more')}</AppButton>
          )}
        </>
      )}
    </div>
  )
}
