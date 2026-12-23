import { expect, test } from '@playwright/test'
import { t } from './i18n'

test.use({ storageState: { cookies: [], origins: [] } })

test('opens the Web App overview and a chapter from the public guide', async ({ page }) => {
  await page.goto('/guide')
  const article = page.locator('article')
  await expect(article.locator('a[href="/guide/web-app"]')).toBeVisible()

  const sidebar = page.getByRole('complementary')
  await sidebar.getByRole('button', { name: t('guide-sidebar.web-app'), exact: true }).click()
  await sidebar.getByRole('link', { name: t('guide-sidebar.web-overview') }).click()
  await expect(page).toHaveURL('/guide/web-app')
  await expect(article.getByRole('heading', { level: 1 })).toContainText(t('guide-sidebar.web-app'))

  const chapter = t('guide-sidebar.web-quick-start')
  await sidebar.getByRole('link', { name: chapter, exact: true }).click()
  await expect(page).toHaveURL('/guide/web-app/quick-start')
  await expect(article.getByRole('heading', { level: 1 })).toContainText(chapter)
})
