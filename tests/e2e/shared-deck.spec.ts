import { test, expect } from '@playwright/test'
import {
  addFactRow,
  createDeck,
  gotoDeckFacts,
  openDeckFromList,
  openDeckSheet,
  publishFromDeckScreen,
  skipUnlessE2ECredentials,
  uniqueName,
} from './helpers'
import { getTestUserAuthStatePath } from './global-setup'
import { t } from './i18n'

test.describe('Shared deck', () => {
  test('should show the shared deck catalog heading on the homepage', async ({ page }) => {
    await page.goto('/')

    await expect(
      page.getByRole('heading', { name: t('deck-sharing.heading') }),
    ).toBeVisible()
  })

  test('should navigate to the shared decks page with the search query', async ({ page }) => {
    await page.goto('/')

    const query = uniqueName('search')
    await page.getByPlaceholder(t('deck-sharing.search-placeholder')).fill(query)
    await page.getByRole('button', { name: t('common.search') })
      .filter({ hasText: t('common.search') })
      .click()

    await expect(page).toHaveURL(new RegExp(`/decks/shared\\?query=${query}$`))
  })

  test('should update the url query when searching on the shared decks page', async ({ page }) => {
    await page.goto('/decks/shared')

    const query = uniqueName('search')
    await page.getByPlaceholder(t('deck-sharing.search-placeholder')).fill(query)

    // The query param is written to the url with a debounce.
    await expect(page).toHaveURL(new RegExp(`query=${query}`))
  })

  test('should find the matching deck card when searching by name', async ({ page }) => {
    await page.goto('/decks/shared')

    const deckName = '大家的日语'
    await page.getByPlaceholder(t('deck-sharing.search-placeholder')).fill(deckName)

    await expect(page.getByRole('link', { name: deckName })).toBeVisible()
  })
})

test.describe('Shared deck import', () => {
  test.use({ storageState: getTestUserAuthStatePath(2) })

  test.beforeEach(() => {
    skipUnlessE2ECredentials(2)
  })

  test('should import a shared deck and apply an update from the author', async ({ browser, page }, testInfo) => {
    test.setTimeout(90_000)
    const deckName = uniqueName('SharedDeckUpdate')
    const authorContext = await browser.newContext({
      baseURL: testInfo.project.use.baseURL as string,
      storageState: getTestUserAuthStatePath(1),
    })
    const authorPage = await authorContext.newPage()

    await createDeck(authorPage, deckName)
    await openDeckFromList(authorPage, deckName)
    expect(await publishFromDeckScreen(authorPage)).toBe('v1')
    const authorDeckPath = new URL(authorPage.url()).pathname
    const sourceDeckId = authorDeckPath.split('/').at(-1)
    expect(sourceDeckId).toBeTruthy()

    await authorPage.goto(`/decks/shared/${sourceDeckId}`)
    const viewOwnDeckLink = authorPage.getByRole('link', {
      name: t('deck-sharing.view-my-deck'),
    })
    await expect(viewOwnDeckLink).toBeVisible()
    await expect(authorPage.getByRole('button', { name: t('deck-sharing.import') })).toHaveCount(0)
    await viewOwnDeckLink.click()
    await expect(authorPage).toHaveURL(authorDeckPath)

    await page.goto('/decks/shared')
    await page.getByPlaceholder(t('deck-sharing.search-placeholder')).fill(deckName)
    await expect(page).toHaveURL(new RegExp(`query=${deckName}`))
    const sharedDeck = page.locator('[data-slot="card"]').filter({ hasText: deckName })
    await expect(sharedDeck).toBeVisible()
    await sharedDeck.click()
    await page.waitForURL(/\/decks\/shared\/[^/]+$/)

    await page.getByRole('button', { name: t('deck-sharing.import') }).click()
    await page.waitForURL(/\/decks\/[^/]+$/)
    const importedDeckPath = new URL(page.url()).pathname

    await gotoDeckFacts(authorPage, deckName)
    await addFactRow(authorPage)
    await openDeckFromList(authorPage, deckName)
    expect(await publishFromDeckScreen(authorPage, true)).toBe('v2')

    // The deck screen shows the update as a badge, like the mobile app.
    await page.reload()
    await page.getByRole('button', { name: t('deck-menu.check-updates') }).click()
    const updatesDialog = page.locator('[data-slot="modal-dialog"]')
    await updatesDialog.getByRole('button', { name: t('updates.review-changes') }).click()
    await expect(updatesDialog.getByText(t('updates.added-section', { entries: 1, cards: 1 }))).toBeVisible()
    await updatesDialog.getByRole('button', { name: t('updates.sync-now') }).click()
    await expect(page.getByText(t('updates.sync-success'))).toBeVisible({ timeout: 15000 })
    await page.keyboard.press('Escape')

    await authorContext.close()

    await page.goto('/decks')
    const importedDeck = page.locator('[data-slot="card"]').filter({
      has: page.locator(`a[href="${importedDeckPath}"]`),
    })
    await expect(importedDeck).toBeVisible()

    await importedDeck.locator('[data-slot="dropdown-trigger"]').click()
    await page
      .locator('[data-slot="dropdown-popover"] [data-slot="menu-item"][data-key="delete"]')
      .click()
    await page.getByRole('button', { name: t('common.confirm') }).click()

    await expect(importedDeck).toHaveCount(0, { timeout: 10000 })
  })

  test('should submit field rename and deck tag contributions for an imported deck', async ({ browser, page }, testInfo) => {
    test.setTimeout(120_000)
    const deckName = uniqueName('SharedDeckContributions')
    const proposedFields = [uniqueName('Front'), uniqueName('Back')]
    const proposedTag = uniqueName('contribution-tag')
    const authorContext = await browser.newContext({
      baseURL: testInfo.project.use.baseURL as string,
      storageState: getTestUserAuthStatePath(1),
    })
    const authorPage = await authorContext.newPage()

    await createDeck(authorPage, deckName)
    await openDeckFromList(authorPage, deckName)
    await publishFromDeckScreen(authorPage)
    const authorDeckPath = new URL(authorPage.url()).pathname

    await page.goto('/decks/shared')
    await page.getByPlaceholder(t('deck-sharing.search-placeholder')).fill(deckName)
    await expect(page).toHaveURL(new RegExp(`query=${deckName}`))
    const sharedDeckLink = page.getByRole('link', { name: deckName })
    await expect(sharedDeckLink).toBeVisible()
    await sharedDeckLink.click()
    await page.waitForURL(/\/decks\/shared\/[^/]+$/)

    await page.getByRole('button', { name: t('deck-sharing.import') }).click()
    await page.waitForURL(/\/decks\/[^/]+$/)
    const importedDeckId = new URL(page.url()).pathname.split('/').at(-1)
    expect(importedDeckId).toBeTruthy()

    // Importers propose from the deck menu's Contributions sheet; saving sends right away.
    const outbox = await openDeckSheet(page, 'outbox')
    await outbox.getByRole('button', { name: t('contributions.field-rename-title') }).click()
    const fieldRenameDialog = page.getByRole('dialog', { name: t('contributions.field-rename-title') })
    await fieldRenameDialog.getByRole('textbox', {
      name: t('contributions.suggested-field', { number: 1 }),
    }).fill(proposedFields[0])
    await fieldRenameDialog.getByRole('textbox', {
      name: t('contributions.suggested-field', { number: 2 }),
    }).fill(proposedFields[1])
    await fieldRenameDialog.getByRole('button', { name: t('common.save') }).click()
    await expect(fieldRenameDialog).toBeHidden()
    await expect(outbox.getByRole('button', { name: t('outbox.tab-sent', { count: 1 }) })).toBeVisible({ timeout: 15000 })

    const proposeTag = async (tag: string, sentCount: number) => {
      await outbox.getByRole('button', { name: t('contributions.deck-tags-title') }).click()
      const deckTagsDialog = page.getByRole('dialog', { name: t('contributions.deck-tags-title') })
      await deckTagsDialog.getByRole('textbox', { name: t('contributions.add-tags') }).fill(tag)
      await deckTagsDialog.getByRole('button', { name: t('common.save') }).click()
      await expect(deckTagsDialog).toBeHidden()
      await expect(outbox.getByRole('button', {
        name: t('outbox.tab-sent', { count: sentCount }),
      })).toBeVisible({ timeout: 15000 })
    }
    await proposeTag(proposedTag, 2)

    const sentKinds = await page.evaluate((storageKey) => {
      const items = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as { kind?: string }[]
      return items.map((item) => item.kind).sort()
    }, `retentio_sent_contribs_v1:${importedDeckId}`)
    expect(sentKinds).toEqual(['deck_tags', 'field_rename'])

    // The author sees an inbox badge on the deck screen and handles each contribution in the sheet.
    await authorPage.goto(authorDeckPath)
    await authorPage.getByRole('button', { name: t('deck-menu.contributions-inbox') }).click()
    const inbox = authorPage.locator('[data-slot="modal-dialog"]')
    const item = (type: string) => inbox.locator('.rounded-xl').filter({
      hasText: t(`author-contributions.types.${type}`),
    })
    await item('field_rename').getByRole('button', { name: t('inbox.accept'), exact: true }).click()
    await expect(item('field_rename')).toHaveCount(0, { timeout: 15000 })
    await item('deck_tag_update').getByRole('button', { name: t('inbox.dismiss') }).click()
    await expect(item('deck_tag_update')).toHaveCount(0, { timeout: 15000 })
    await authorPage.keyboard.press('Escape')

    await proposeTag(uniqueName('resolved-tag'), 3)

    await authorPage.reload()
    await authorPage.getByRole('button', { name: t('deck-menu.contributions-inbox') }).click()
    await item('deck_tag_update').getByRole('button', { name: t('inbox.resolve') }).click()
    await expect(item('deck_tag_update')).toHaveCount(0, { timeout: 15000 })

    await authorContext.close()
  })
})
