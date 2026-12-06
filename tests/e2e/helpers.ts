import fs from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { API_BASE_URL, JWT_COOKIE_NAME } from '../../src/config/index'
import { getTestUserAuthStatePath } from './global-setup'
import { t } from './i18n'

export function skipUnlessE2ECredentials(user: 1 | 2 = 1) {
  const suffix = user === 1 ? '' : `_${user}`
  test.skip(
    !process.env[`E2E_USERNAME${suffix}`] || !process.env[`E2E_PASSWORD${suffix}`],
    `Requires E2E_USERNAME${suffix} and E2E_PASSWORD${suffix}`,
  )
}

export function uniqueName(prefix: string) {
  return `${prefix}${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

/**
 * 创建一个 deck，成功后会 redirect 回 /decks
 */
export async function createDeck(page: Page, name = 'TestDeck', tags?: string[]) {
  await page.goto('/decks/create')
  await page.locator('input[name="name"]').fill(name)

  const fieldInputs = page.locator('input[name="fields"]')
  await fieldInputs.nth(0).fill('field1')
  await fieldInputs.nth(1).fill('field2')

  if (tags?.length) {
    await selectTagsInDeckForm(page, tags)
  }

  await page.locator('button[type="submit"]').click()
  await page.waitForURL('/decks', { timeout: 10000 })
}

/**
 * 从 decks 列表打开指定 deck（或第一个）的编辑页
 */
export async function openDeckEditFromList(page: Page, deckName?: string) {
  await page.goto('/decks')

  const card = deckName
    ? page.locator('[data-slot="card"]').filter({ hasText: deckName }).first()
    : page.locator('[data-slot="card"]').first()
  await expect(card).toBeVisible()
  await card.locator('[data-slot="dropdown-trigger"]').click()
  await page
    .locator('[data-slot="dropdown-popover"] [data-slot="menu-item"][data-key="edit"]')
    .click()
  await page.waitForURL(/\/decks\/[^/]+\/edit$/)
}

/**
 * 提交 deck 表单并等待回到 /decks
 */
export async function submitDeckForm(page: Page) {
  await page.locator('button[type="submit"]').click()
  await page.waitForURL('/decks', { timeout: 10000 })
}

/**
 * 进入指定 deck 的 facts 页面
 */
export async function gotoDeckFacts(page: Page, deckName: string) {
  await page.goto('/decks')

  const card = page.locator('[data-slot="card"]').filter({ hasText: deckName }).first()
  await expect(card).toBeVisible()
  await card.locator('[data-slot="dropdown-trigger"]').click()
  await page
    .locator('[data-slot="dropdown-popover"] [data-slot="menu-item"][data-key="facts"]')
    .click()

  await page.waitForURL(/\/decks\/[^/]+\/facts$/)
  await expect(page.locator('.jss_worksheet')).toBeVisible()
}

/**
 * 进入第一个 deck 的 facts 页面（没有 deck 时先创建一个），
 * 返回时表格已渲染
 */
export async function gotoFirstDeckFacts(page: Page) {
  await page.goto('/decks')
  await page.waitForLoadState('networkidle')

  const cards = page.locator('[data-slot="card"]')
  const count = await cards.count()
  if (count === 0) {
    await createDeck(page)
    await page.waitForLoadState('networkidle')
  }

  // 卡片点击会进入学习页，改为打开第一个 deck 卡片的下拉菜单，点击 facts 菜单项
  await cards.first().locator('[data-slot="dropdown-trigger"]').click()
  await page
    .locator('[data-slot="dropdown-popover"] [data-slot="menu-item"][data-key="facts"]')
    .click()

  // 进入 facts 页面，等待表格渲染
  await page.waitForURL(/\/decks\/[^/]+\/facts$/)
  await expect(page.locator('.jss_worksheet')).toBeVisible()
}

/** facts 页标题里的词条总数（“All Entries(n)”）；表格末尾总有一个空行，不能用行数判断 */
async function factsTotal(page: Page) {
  const text = await page.getByText(/All Entries\(\d+\)/).textContent()
  return Number(text?.match(/\((\d+)\)/)?.[1] ?? 0)
}

/** 滚动到表格末尾并选中最后一个词条下方的第一个空行 */
export async function selectFirstEmptyRow(page: Page) {
  const total = await factsTotal(page)
  await factsScroller(page).evaluate((el) => { el.scrollTop = el.scrollHeight })
  await factCell(page, total, 0).click()
  await expect(factCell(page, total, 0)).toHaveClass(/highlight-selected/)
  return total
}

/**
 * 在当前 facts 页面新建一行：选中第一个空行，输入文字后保存为新词条，等待总数增加
 */
export async function addFactRow(page: Page, text = 'new fact') {
  const totalBefore = await selectFirstEmptyRow(page)
  await typeIntoSelectedCell(page, text)

  await expect(async () => {
    expect(await factsTotal(page)).toBeGreaterThan(totalBefore)
  }).toPass({ timeout: 10000 })
}

/** 在选中的单元格里打字（像电子表格一样直接开始编辑），Enter 保存 */
export async function typeIntoSelectedCell(page: Page, text: string) {
  await page.keyboard.type(text)
  await page.keyboard.press('Enter')
}

/** facts 列头单元格 */
export function columnHeader(page: Page, columnIndex: number) {
  return page.locator(`.jss_worksheet thead td[data-x="${columnIndex}"]`)
}

/**
 * 读取 facts 列头文本
 */
export async function getColumnHeaderText(page: Page, columnIndex: number): Promise<string> {
  return (await columnHeader(page, columnIndex).textContent()) ?? ''
}

/**
 * 第一行第一个 fact 数据单元格（不含行号列）
 */
export function firstFactDataCell(page: Page) {
  return factCell(page, 0, 0)
}

/**
 * 编辑第一行第一列 fact 单元格文本
 */
export async function editFirstFactCell(page: Page, text: string) {
  const cell = firstFactDataCell(page)

  const savePromise = page.waitForResponse(
    (r) => r.request().method() === 'PATCH' && /\/api\/decks\/[^/]+\/facts\//.test(r.url()) && r.ok(),
  )

  await editCell(page, cell, text)
  await savePromise

  await expect(cell).toContainText(text, { timeout: 5000 })
}

/** 双击单元格进入编辑，替换为 text，Enter 保存 */
export async function editCell(page: Page, cell: Locator, text: string) {
  await cell.dblclick()
  const editor = cell.locator('input, textarea')
  await expect(editor).toBeVisible({ timeout: 5000 })
  await editor.fill(text)
  await editor.press('Enter')
  await expect(cell.locator('input, textarea')).toHaveCount(0, { timeout: 5000 })
}

/**
 * 重命名 facts 表格指定列头（双击列头，在框里输入，Enter 保存）
 */
export async function renameColumn(page: Page, columnIndex: number, newName: string) {
  const input = page.locator('.facts-grid-header-input')
  await columnHeader(page, columnIndex).dblclick()
  await expect(input).toBeVisible()

  const savePromise = page.waitForResponse(
    (r) => r.request().method() === 'PATCH' && /\/api\/decks\/[^/]+$/.test(r.url()) && r.ok(),
  )
  await input.fill(newName)
  await input.press('Enter')
  await savePromise

  await expect.poll(async () => getColumnHeaderText(page, columnIndex)).toContain(newName)
}

/**
 * 右键第一个 fact 单元格，点击右键菜单项（attachment / tag / delete）
 */
export async function chooseFirstFactCellMenuItem(page: Page, key: 'attachment' | 'tag' | 'delete') {
  const item = page.locator(`[data-slot="dropdown-popover"] [data-slot="menu-item"][data-key="${key}"]`)
  // 行数据按块异步加载，加载前右键不会弹出菜单，需重试
  await expect(async () => {
    await firstFactDataCell(page).click({ button: 'right' })
    await expect(item).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 10000 })
  await item.click()
}

/**
 * 通过单元格右键菜单删除第一行 fact
 */
export async function deleteFirstFactViaCellMenu(page: Page) {
  const totalBefore = await factsTotal(page)
  await chooseFirstFactCellMenuItem(page, 'delete')
  await page.getByRole('button', { name: 'Confirm' }).click()
  await page.waitForURL(/\/decks\/[^/]+\/facts$/)
  await expect(async () => {
    expect(await factsTotal(page)).toBeLessThan(totalBefore)
  }).toPass({ timeout: 10000 })
}

/**
 * 打开 /tags 页面
 */
export async function gotoTagsPage(page: Page) {
  await page.goto('/tags')
  await page.waitForLoadState('networkidle')
}

/**
 * Tags 列表页上的 tag chip（TagItem）
 */
export function tagChipOnLibrary(page: Page, tagName: string) {
  return page.locator('[data-slot="chip"]').filter({ hasText: tagName }).first()
}

/**
 * 打开 tag 创建/编辑 modal 的 + 按钮（Tags 列表页）
 */
export async function openTagLibraryCreateModal(page: Page) {
  await page.locator('[data-testid="create-button"]').click()
  await expect(tagFormModal(page)).toBeVisible()
}

function tagFormModal(page: Page) {
  return page.getByRole('dialog').filter({ has: page.locator('input[name="name"]') })
}

/**
 * 填写并提交 tag 表单 modal
 */
export async function fillAndSubmitTagForm(
  page: Page,
  options: { name: string, description?: string },
): Promise<'created' | 'at-limit'> {
  const modal = tagFormModal(page)
  await expect(modal).toBeVisible()
  await modal.locator('input[name="name"]').fill(options.name)
  if (options.description) {
    await modal.locator('textarea[name="description"]').fill(options.description)
  }

  // Tag library/picker forms submit via Next.js server actions, not browser /api/tags calls.
  await modal.getByRole('button', { name: 'Save' }).click()

  let outcome: 'created' | 'at-limit' = 'created'
  await expect.poll(async () => {
    if (await page.getByText('maximum number of tags reached').count() > 0) {
      outcome = 'at-limit'
      return true
    }
    if (!(await modal.isVisible())) {
      outcome = 'created'
      return true
    }
    return false
  }, { timeout: 15000 }).toBe(true)

  return outcome
}

/**
 * Ensure a tag exists for deck/fact tests. Creates when possible; reuses an existing tag when at user limit.
 */
export async function ensureTagViaLibrary(
  page: Page,
  options: { name: string, description?: string },
): Promise<string> {
  await gotoTagsPage(page)
  await openTagLibraryCreateModal(page)
  const outcome = await fillAndSubmitTagForm(page, options)
  if (outcome === 'created') {
    await expect(tagChipOnLibrary(page, options.name)).toBeVisible()
    return options.name
  }

  const modal = tagFormModal(page)
  await modal.getByRole('button', { name: 'Cancel' }).click()
  await expect(modal).toBeHidden()

  const firstChip = page.locator('[data-slot="chip"]').first()
  await expect(firstChip).toBeVisible()
  const tagName = await firstChip.evaluate((el) => el.getAttribute('data-tag-name')?.trim() ?? '')
  if (!tagName) {
    throw new Error('E2E setup failed: at tag limit and no existing tags on /tags')
  }
  return tagName
}

/**
 * Ensure a tag exists on /tags for deck/fact tests. Creates when possible;
 * reuses an existing tag when the user tag limit is reached. Always verifies
 * the returned tag chip is visible on the library page.
 */
export async function ensureAndVerifyTagViaLibrary(
  page: Page,
  options: { name: string, description?: string },
): Promise<string> {
  const tagName = await ensureTagViaLibrary(page, options)
  await expect(tagChipOnLibrary(page, tagName)).toBeVisible()
  return tagName
}

/**
 * 在 /tags 页面打开 tag 的 action 菜单
 */
export async function openTagLibraryMenu(page: Page, tagName: string) {
  const chip = tagChipOnLibrary(page, tagName)
  await chip.locator('[data-slot="dropdown-trigger"]').click()
}

/**
 * 在 /tags 页面编辑 tag
 */
export async function editTagViaLibrary(page: Page, tagName: string, newName: string) {
  await gotoTagsPage(page)
  await openTagLibraryMenu(page, tagName)
  await page.locator('[data-slot="dropdown-popover"] [data-slot="menu-item"][data-key="edit"]').click()
  await fillAndSubmitTagForm(page, { name: newName })
  await expect(tagChipOnLibrary(page, newName)).toBeVisible()
}

/**
 * 在 /tags 页面删除 tag
 */
export async function deleteTagViaLibrary(page: Page, tagName: string) {
  await gotoTagsPage(page)
  await openTagLibraryMenu(page, tagName)
  await page.locator('[data-slot="dropdown-popover"] [data-slot="menu-item"][data-key="delete"]').click()
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect(tagChipOnLibrary(page, tagName)).toHaveCount(0, { timeout: 10000 })
}

/**
 * 从 decks 列表进入 deck 详情页
 */
export async function openDeckFromList(page: Page, deckName: string) {
  await page.goto('/decks')
  await page.waitForLoadState('networkidle')
  const card = page.locator('[data-slot="card"]').filter({ hasText: deckName }).first()
  await expect(card).toBeVisible()
  await card.getByRole('link', { name: deckName }).click()
  await page.waitForURL(/\/decks\/[^/]+$/)
}

/** On the deck screen: open one of the deck menu's sheets (publish, inbox, outbox, updates…). */
export async function openDeckSheet(page: Page, key: string) {
  await page.getByRole('button', { name: t('common.deck-options') }).click()
  await page.locator(`[data-slot="dropdown-popover"] [data-slot="menu-item"][data-key="${key}"]`).click()
  // The menu's popover is a dialog too while it closes, so pick the sheet; a form opened from it stacks after it.
  const dialog = page.locator('[data-slot="modal-dialog"]').first()
  await expect(dialog).toBeVisible()
  return dialog
}

/** On the deck screen: publish (or publish the next version) from the deck menu; returns the published version. */
export async function publishFromDeckScreen(page: Page, isUpdate = false) {
  const dialog = await openDeckSheet(page, 'publish')
  const button = isUpdate ? t('deck-menu.publish-update') : t('deck-sharing.publish')
  await dialog.getByRole('button', { name: button, exact: true }).click()
  await expect(dialog.getByText(t('deck-menu.published'))).toBeVisible({ timeout: 15000 })
  const version = await dialog.getByText(/^v\d+$/).textContent()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  return version
}

/**
 * 打开 deck 表单中的 TagPicker
 */
export async function openDeckTagPicker(page: Page) {
  const picker = page.getByRole('group').filter({ hasText: 'Select tags' })
  await picker.scrollIntoViewIfNeeded()
  await picker.click()
  await expect(page.getByPlaceholder('Search tags...')).toBeVisible()
}

/**
 * 在 deck 表单 TagPicker 中选择已有 tag
 */
export async function selectTagsInDeckForm(page: Page, tagNames: string[]) {
  for (const tagName of tagNames) {
    await openDeckTagPicker(page)
    await page.getByRole('option', { name: tagName }).click()
    await page.keyboard.press('Escape')
    await expect(page.locator('[aria-label="selected tag"]').getByText(tagName)).toBeVisible()
  }
}

/**
 * 在 deck 表单 TagPicker 内联创建 tag
 */
export async function createTagInDeckPicker(page: Page, tagName: string) {
  await openDeckTagPicker(page)
  await page.locator('#tag-picker-add-button').click()
  await fillAndSubmitTagForm(page, { name: tagName })
  await expect(page.locator('[aria-label="selected tag"]').getByText(tagName)).toBeVisible()
}

/**
 * 从 deck 表单 TagPicker 移除已选 tag chip
 */
export async function removeTagChipInDeckForm(page: Page, tagName: string) {
  const chip = page.locator('[aria-label="selected tag"]').locator('[data-slot="tag"]').filter({ hasText: tagName })
  await chip.getByRole('button').click()
  await expect(page.locator('[aria-label="selected tag"]').getByText(tagName, { exact: true })).toHaveCount(0)
}

/**
 * deck 详情页上的 tag chip（只读 TagItem）
 */
export function selectedTagInDeckForm(page: Page, tagName: string) {
  return page.locator('[aria-label="selected tag"]').getByText(tagName)
}

/**
 * 打开第一行 fact 的 tags modal
 */
export async function openFirstFactTagsModal(page: Page) {
  await chooseFirstFactCellMenuItem(page, 'tag')
  const modal = factTagsModal(page)
  await expect(modal).toBeVisible()
  await expect(modal.locator('[data-slot="spinner"]')).toHaveCount(0, { timeout: 10000 })
}

export function factTagsModal(page: Page) {
  return page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Tags' }) })
}

/**
 * 关闭 fact tags modal
 */
export async function closeFactTagsModal(page: Page) {
  await factTagsModal(page).locator('[data-slot="button"].button--secondary').filter({ hasText: 'Close' }).click()
  await expect(factTagsModal(page)).toBeHidden()
}

/**
 * fact tags modal 中的 tag 元素
 */
export function factModalTag(page: Page, tagName: string) {
  return factTagsModal(page).getByRole('gridcell', { name: tagName })
}

/**
 * 在 fact tags modal 中切换 tag 选中状态
 */
export async function toggleTagInFactModal(page: Page, tagName: string) {
  const modal = factTagsModal(page)
  const tag = modal.locator('[data-slot="tag"]').filter({ hasText: tagName }).first()
  const wasSelected = await isTagSelectedInFactModal(page, tagName)

  const responsePromise = page.waitForResponse(
    (r) => {
      const method = wasSelected ? 'DELETE' : 'PUT'
      return r.request().method() === method
        && /\/api\/decks\/[^/]+\/facts\/[^/]+\/tags\/[^/]+$/.test(r.url())
        && r.ok()
    },
  )
  await tag.scrollIntoViewIfNeeded()
  await tag.click()
  await responsePromise
}

/**
 * fact tags modal 内的 + 创建按钮
 */
export function factModalCreateButton(page: Page) {
  return factTagsModal(page).locator('button[data-slot="button"].button--icon-only.button--primary')
}

/**
 * 在 fact tags modal 内联创建 tag
 */
export async function createTagInFactModal(page: Page, tagName: string) {
  await factModalCreateButton(page).click()
  const associatePromise = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && /\/api\/decks\/[^/]+\/facts\/[^/]+\/tags\/[^/]+$/.test(r.url()) && r.ok(),
  )
  await fillAndSubmitTagForm(page, { name: tagName })
  await associatePromise
}

/**
 * 检查 fact tags modal 中 tag 是否选中
 */
export async function isTagSelectedInFactModal(page: Page, tagName: string): Promise<boolean> {
  const modal = factTagsModal(page)
  const tag = modal.locator('[data-slot="tag"]').filter({ hasText: tagName }).first()
  if (await tag.getAttribute('data-selected') === 'true') return true
  if (await tag.getAttribute('aria-pressed') === 'true') return true
  const selectedClass = await tag.getAttribute('class')
  return selectedClass?.includes('selected') ?? false
}

/**
 * 新建一个 deck，并通过 API 直接追加 count 个词条（fN / bN），然后打开它的 facts 页面
 */
export async function gotoSeededDeckFacts(page: Page, prefix: string, count: number) {
  const deckName = uniqueName(prefix)
  await createDeck(page, deckName)
  await gotoDeckFacts(page, deckName)
  const deckId = page.url().match(/\/decks\/([^/]+)\/facts/)![1]
  const state = JSON.parse(fs.readFileSync(getTestUserAuthStatePath(1), 'utf8')) as {
    cookies: { name: string; value: string }[]
  }
  const token = state.cookies.find((c) => c.name === JWT_COOKIE_NAME)!.value
  const facts = Array.from({ length: count }, (_, i) => ({ entries: [{ text: `f${i}` }, { text: `b${i}` }] }))
  const res = await fetch(`${API_BASE_URL}/api/decks/${deckId}/facts/append`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ facts }),
  })
  expect(res.ok).toBe(true)
  await page.reload()
  await expect(page.getByText(`All Entries(${count})`)).toBeVisible()
  return deckId
}

/** facts 表格中第 row 行、第 col 个字段单元格（不含行号列） */
export function factCell(page: Page, row: number, col: number) {
  return page.locator(`.jss_worksheet tbody td[data-x="${col}"][data-y="${row}"]`)
}

/** facts 表格中第 row 行的行号（ID）单元格 */
export function factIdCell(page: Page, row: number) {
  return page.locator(`.jss_worksheet tbody tr[data-y="${row}"] > td:first-child`)
}

/** 当前选中（键盘所在）的单元格文本 */
export function focusedFactCellText(page: Page) {
  return page.evaluate(() => document.querySelector('.jss_worksheet td.highlight-selected')?.textContent ?? null)
}

/** facts 表格的滚动区域 */
export function factsScroller(page: Page) {
  return page.locator('.facts-sheet .jss_content')
}

/** 表格滚动位置对应的第一行行号 */
export function factsTopRow(page: Page) {
  return factsScroller(page).evaluate((el) => {
    const row = el.querySelector<HTMLElement>('tbody tr')
    return Math.round(el.scrollTop / (row?.offsetHeight || 1))
  })
}

/** 右键菜单（只会有一个） */
export function factCellMenu(page: Page) {
  return page.locator('[data-slot="dropdown-popover"]')
}

