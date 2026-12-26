'use client'
import type { DeckCatalogItem } from '@/modules/deck-sharing/deck-sharing.schema'
import { Card, Chip } from '@heroui/react'
import { User, Layers, CalendarDays, Download, Users, Globe } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { useActionState, useCallback, useEffect, useMemo } from 'react'
import type { FormEventHandler } from 'react'
import { useFormatter } from 'next-intl'
import LayoutPage from '@/components/layout/LayoutPage'
import AppButton from '@/components/app/AppButton'
import { AppButtonLink } from '@/components/app/AppButtonLink'
import { useUserContext } from '@/context/UserContext'
import { showFailToast } from '@/lib/ui'
import { importDeckAction } from '@/modules/deck-sharing/deck-sharing.action'
import { userLabel } from '@/utils/string'
import QaVerifiedBadge from '@/components/decks/QaVerifiedBadge'
import CatalogContributors from '@/components/decks/CatalogContributors'
import OpenInAppButton from '@/components/app/OpenInAppButton'
import AppLink from '@/components/app/AppLink'
import { ANDROID_INSTALL_PATH } from '@/config'
import { useMobilePlatform } from '@/hooks/useMobilePlatform'

interface SharedDecksDetailProps {
  deck: DeckCatalogItem
  importedDeckId: string | null
  ownedDeckId: string | null
}

export default function SharedDecksDetail({
  deck,
  importedDeckId,
  ownedDeckId,
}: SharedDecksDetailProps) {
  const t = useTranslations()
  const { isLogin, accessAction } = useUserContext()
  const format = useFormatter()
  const platform = useMobilePlatform()
  const [state, action, isPending] = useActionState(
    importDeckAction.bind(null, deck.id),
    null,
  )

  const publishedAt = useMemo(
    () => format.dateTime(new Date(deck.published_at), { dateStyle: 'medium' }),
    [deck.published_at, format],
  )

  const appPath = `/decks/shared/${encodeURIComponent(deck.id)}`
  const contributorCount = deck.contributor_count ?? 0

  const handleImport = useCallback<FormEventHandler<HTMLFormElement>>(
    (event) => {
      if (isLogin) return

      event.preventDefault()
      accessAction(() => {})
    },
    [isLogin, accessAction],
  )
  useEffect(() => {
    if (state?.error) showFailToast(state.error)
  }, [state])

  return (
    <LayoutPage
      breadcrumbs={[
        { href: '/decks', title: t('term.decks') },
        { href: '/decks/shared', title: t('term.deck-sharing') },
        { href: `/decks/shared/${deck.id}`, title: deck.name },
      ]}
    >
      <Card>
        <Card.Header>
          <Card.Title className="flex items-center gap-1.5 text-lg font-semibold">
            {deck.name}
            {deck.qa_verified && <QaVerifiedBadge className="size-5" />}
          </Card.Title>
          <div className="flex items-center gap-1.5 text-sm text-muted">
            <User className="size-3.5 shrink-0" />
            <span className="sr-only">{t('deck-sharing.creator')}</span>
            <span>{userLabel(deck.owner, deck.owner_display_name)}</span>
          </div>
        </Card.Header>

        <Card.Content className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <MetaChip icon={<Layers />}>
              {t('deck-sharing.cards-count', { count: deck.card_count ?? deck.fact_count })}
            </MetaChip>
            <MetaChip icon={<Download />}>
              {t('deck-sharing.import-count', { count: deck.import_count ?? 0 })}
            </MetaChip>
            {contributorCount > 0 && (
              <MetaChip icon={<Users />}>
                {t('deck-sharing.contributor-count', { count: contributorCount })}
              </MetaChip>
            )}
            <MetaChip icon={<CalendarDays />}>
              <span className="sr-only">{t('deck-sharing.published-at')} </span>
              {publishedAt}
            </MetaChip>
            <MetaChip icon={<Globe />}>{t('deck-sharing.version', { version: deck.published_version })}</MetaChip>
          </div>

          {deck.fields.length > 0 && (
            <Section label={t('deck-sharing.fields')}>
              <div className="flex flex-wrap gap-1.5">
                {deck.fields.map((field) => <Chip key={field} size="sm" color="accent" variant="soft">{field}</Chip>)}
              </div>
            </Section>
          )}

          {(deck.deck_tag_names ?? []).length > 0 && (
            <Section label={t('deck-sharing.tags')}>
              <div className="flex flex-wrap gap-1.5">
                {deck.deck_tag_names?.map((tag) => <Chip key={tag} size="sm" variant="soft">{tag}</Chip>)}
              </div>
            </Section>
          )}

          {deck.description && (
            <Section label={t('deck-sharing.about')}>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{deck.description}</p>
            </Section>
          )}

          {(deck.contributors ?? []).length > 0 && (
            <Section label={t('deck-sharing.contributors')}>
              <CatalogContributors deck={deck} />
            </Section>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            {ownedDeckId
              ? (
                <AppButtonLink href={`/decks/${ownedDeckId}`}>
                  {t('deck-sharing.view-my-deck')}
                </AppButtonLink>
              )
              : (importedDeckId
                ? (
                  <AppButtonLink href={`/decks/${importedDeckId}`}>
                    {t('deck-sharing.go-study')}
                  </AppButtonLink>
                )
                : (
                  // Phones open the app (or its store page), with a web import below; desktop imports here.
                  <OpenInAppButton
                    path={appPath}
                    fallback={(
                      <form action={action} onSubmit={handleImport}>
                        <AppButton type="submit" isPending={isPending}>
                          {t('deck-sharing.import')}
                        </AppButton>
                      </form>
                    )}
                  >
                    {t('deck-sharing.import')}
                  </OpenInAppButton>
                ))}
          </div>
          {(ownedDeckId || importedDeckId) && (
            <OpenInAppButton path={appPath} variant="ghost" size="sm" fullWidth>
              {t('deck-sharing.open-in-app')}
            </OpenInAppButton>
          )}
          {/* In-app browsers (e.g. of chat apps) may not be able to open the app or its store page. */}
          {platform && !ownedDeckId && !importedDeckId && (
            <form action={action} onSubmit={handleImport}>
              <AppButton type="submit" variant="ghost" size="sm" fullWidth isPending={isPending}>
                {t('deck-sharing.import-on-web')}
              </AppButton>
            </form>
          )}
          {/* The Play listing is only visible to testers. */}
          {platform === 'android' && (
            <p className="text-center text-sm">
              <AppLink href={ANDROID_INSTALL_PATH}>{t('deck-sharing.join-android-test')}</AppLink>
            </p>
          )}
        </Card.Content>
      </Card>
    </LayoutPage>
  )
}

function MetaChip({ icon, children }: { icon: ReactNode, children: ReactNode }) {
  return (
    <span
      className="flex items-center gap-1.5 rounded-md border border-border/60 px-2.5 py-1 text-xs text-muted
        [&>svg]:size-3.5"
    >
      {icon}
      <span>{children}</span>
    </span>
  )
}

function Section({ label, children }: { label: string, children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xs font-medium tracking-wide text-muted">{label}</h2>
      {children}
    </section>
  )
}
