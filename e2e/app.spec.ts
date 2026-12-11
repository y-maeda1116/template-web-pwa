import { expect, test } from '@playwright/test';

test('項目を追加でき、再読み込みしても残る', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('やること').fill('牛乳');
  await page.getByRole('button', { name: '追加' }).click();
  await expect(page.getByText('牛乳')).toBeVisible();

  await page.reload();
  await expect(page.getByText('牛乳')).toBeVisible();
});

test('コンソールエラーと CSP 違反が無い', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'My PWA' })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);

  expect(errors).toEqual([]);
});

test('オフラインでも開ける', async ({ page, context }) => {
  await page.goto('./');
  // Service Worker がページを制御し、事前キャッシュが終わるまで待つ
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole('heading', { name: 'My PWA' })).toBeVisible();
  await page.getByLabel('やること').fill('オフラインで追加');
  await page.getByRole('button', { name: '追加' }).click();
  await expect(page.getByText('オフラインで追加')).toBeVisible();
});
