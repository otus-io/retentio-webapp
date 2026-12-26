import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${Object.values(values).join(',')}` : key,
  useFormatter: () => ({ dateTime: () => 'date' }),
}))
vi.mock('@/components/layout/LayoutPage', () => ({ default: ({ children }: { children: ReactNode }) => <main>{children}</main> }))
vi.mock('@/components/app/AppLink', () => ({
  default: ({ href, children }: { href: string, children: ReactNode }) => <a href={href}>{children}</a>,
}))
vi.mock('@/components/app/AppButton', async () => ({ default: (await import('../../helpers/heroui')).AppButtonMock }))
vi.mock('@/components/app/AppButtonLink', () => ({
  AppButtonLink: ({ href, children }: { href: string, children: ReactNode }) => <a href={href}>{children}</a>,
}))
vi.mock('@/context/UserContext', () => ({ useUserContext: () => ({ isLogin: true, accessAction: vi.fn() }) }))
vi.mock('@/modules/deck-sharing/deck-sharing.action', () => ({ importDeckAction: vi.fn() }))

import SharedDecksDetail from '@/components/decks/SharedDecksDetail'
import { importDeckAction } from '@/modules/deck-sharing/deck-sharing.action'
import type { DeckCatalogItem } from '@/modules/deck-sharing/deck-sharing.schema'
import { ANDROID_INSTALL_PATH } from '@/config'
import { androidAppIntentUrl } from '@/utils/app-link'

const deck: DeckCatalogItem = {
  id: 'src-1',
  name: 'N5',
  owner: 'alice',
  fields: [],
  published_version: 1,
  fact_count: 3,
  published_at: '2026-05-22T12:00:00Z',
}

describe('SharedDecksDetail', () => {
  it('imports through the app on mobile, without a duplicate Open in app link', () => {
    const userAgent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 14)')
    render(<SharedDecksDetail deck={deck} importedDeckId={null} ownedDeckId={null} />)

    expect(screen.getByRole('link', { name: 'deck-sharing.import' }).getAttribute('href')).toBe(
      androidAppIntentUrl('/decks/shared/src-1'),
    )
    expect(screen.queryByRole('button', { name: 'deck-sharing.import' })).toBeNull()
    expect(screen.queryByText('deck-sharing.open-in-app')).toBeNull()
    userAgent.mockRestore()
  })

  it.each([
    ['Mozilla/5.0 (Linux; Android 14)', ANDROID_INSTALL_PATH],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', undefined],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', undefined],
  ])('links to the tester guide only on Android: %s', (ua, href) => {
    const userAgent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
    render(<SharedDecksDetail deck={deck} importedDeckId={null} ownedDeckId={null} />)

    expect(screen.queryByText('deck-sharing.join-android-test')?.getAttribute('href')).toBe(href)
    userAgent.mockRestore()
  })

  it('imports on the web on desktop', () => {
    render(<SharedDecksDetail deck={deck} importedDeckId={null} ownedDeckId={null} />)
    expect(screen.getByRole('button', { name: 'deck-sharing.import' })).toBeTruthy()
    expect(screen.queryByText('deck-sharing.import-on-web')).toBeNull()
  })

  it.each([
    'Mozilla/5.0 (Linux; Android 14)',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
  ])('can still import on the web on a phone: %s', async (ua) => {
    vi.mocked(importDeckAction).mockClear()
    const userAgent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
    render(<SharedDecksDetail deck={deck} importedDeckId={null} ownedDeckId={null} />)

    fireEvent.click(screen.getByRole('button', { name: 'deck-sharing.import-on-web' }))
    await waitFor(() => expect(importDeckAction).toHaveBeenCalledOnce())
    expect(vi.mocked(importDeckAction).mock.calls[0][0]).toBe('src-1')
    userAgent.mockRestore()
  })

  it.each([
    ['own-1', null],
    [null, 'imp-1'],
  ])('offers Open in app on mobile for an owned (%s) or imported (%s) deck', (ownedDeckId, importedDeckId) => {
    const userAgent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 14)')
    render(<SharedDecksDetail deck={deck} importedDeckId={importedDeckId} ownedDeckId={ownedDeckId} />)

    expect(screen.getByRole('link', { name: 'deck-sharing.open-in-app' }).getAttribute('href')).toBe(
      androidAppIntentUrl('/decks/shared/src-1'),
    )
    expect(screen.queryByText('deck-sharing.import-on-web')).toBeNull()
    userAgent.mockRestore()
  })

  it('shows the total import count, defaulting to zero', () => {
    const { unmount } = render(
      <SharedDecksDetail deck={{ ...deck, import_count: 42 }} importedDeckId={null} ownedDeckId={null} />,
    )
    expect(screen.getByText('deck-sharing.import-count:42')).toBeTruthy()
    unmount()

    render(<SharedDecksDetail deck={deck} importedDeckId={null} ownedDeckId={null} />)
    expect(screen.getByText('deck-sharing.import-count:0')).toBeTruthy()
  })

  it('names the creator by display name, or username without one', () => {
    const { unmount } = render(
      <SharedDecksDetail deck={{ ...deck, owner_display_name: 'Alice T.' }} importedDeckId={null} ownedDeckId={null} />,
    )
    expect(screen.getByText('Alice T.')).toBeTruthy()
    expect(screen.queryByText('alice')).toBeNull()
    unmount()

    render(<SharedDecksDetail deck={deck} importedDeckId={null} ownedDeckId={null} />)
    expect(screen.getByText('@alice')).toBeTruthy()
  })

  it('shows what the app shows: badge, counts, version, fields, tags, description and contributors', () => {
    render(
      <SharedDecksDetail
        deck={{
          ...deck,
          qa_verified: true,
          card_count: 6,
          contributor_count: 1,
          contributors: ['carol'],
          contributor_display_names: { carol: 'Carol M.' },
          fields: ['English', 'Japanese'],
          deck_tag_names: ['JLPT N5'],
          description: 'Core words',
        }}
        importedDeckId={null}
        ownedDeckId={null}
      />,
    )
    expect(screen.getByRole('img', { name: 'qa-verified' })).toBeTruthy()
    expect(screen.getByText('deck-sharing.cards-count:6')).toBeTruthy()
    expect(screen.getByText('deck-sharing.contributor-count:1')).toBeTruthy()
    expect(screen.getByText('deck-sharing.version:1')).toBeTruthy()
    expect(screen.getByText('deck-sharing.published-at')).toBeTruthy()
    expect(screen.getByText('Japanese')).toBeTruthy()
    expect(screen.getByText('JLPT N5')).toBeTruthy()
    expect(screen.getByText('Core words')).toBeTruthy()
    expect(screen.getByText('deck-sharing.contributors')).toBeTruthy()
    expect(screen.getByText('Carol M.')).toBeTruthy()
  })

  it('links to the owned or imported deck instead of importing', () => {
    const { unmount } = render(<SharedDecksDetail deck={deck} importedDeckId={null} ownedDeckId="own-1" />)
    expect(screen.getByText('deck-sharing.view-my-deck').getAttribute('href')).toBe('/decks/own-1')
    unmount()

    render(<SharedDecksDetail deck={deck} importedDeckId="imp-1" ownedDeckId={null} />)
    expect(screen.getByText('deck-sharing.go-study').getAttribute('href')).toBe('/decks/imp-1')
    expect(screen.queryByText('deck-sharing.import')).toBeNull()
  })

  it('leaves out what a deck does not have and counts entries from older servers', () => {
    render(<SharedDecksDetail deck={deck} importedDeckId={null} ownedDeckId={null} />)
    expect(screen.queryByRole('img', { name: 'qa-verified' })).toBeNull()
    expect(screen.getByText('deck-sharing.cards-count:3')).toBeTruthy()
    for (const label of ['contributor-count', 'fields', 'tags', 'about', 'contributors']) {
      expect(screen.queryByText(new RegExp(`^deck-sharing\\.${label}`))).toBeNull()
    }
  })
})
