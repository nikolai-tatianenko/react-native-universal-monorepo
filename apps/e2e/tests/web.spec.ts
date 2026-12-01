import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_HASH, WEB_TARGETS } from './targets';

const primaryBackground = (page: Page) =>
  page
    .getByRole('button', { name: 'Primary', exact: true })
    .evaluate((el) => getComputedStyle(el).backgroundColor);

for (const target of WEB_TARGETS) {
  test.describe(target.name, () => {
    test('renders the shared screen with design tokens applied', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(target.url);

      await expect(
        page.getByRole('heading', { level: 1, name: /^One interface\.\s*Every device\.$/ }),
      ).toBeVisible();
      await expect(page.getByText(target.host, { exact: true })).toBeVisible();
      // --uds-primary (brand-600) must reach the DOM: classes beat react-native-web resets.
      expect(await primaryBackground(page)).toBe('rgb(79, 70, 229)');
      expect(errors).toEqual([]);
    });

    test('hashes through the platform bridge (WebCrypto)', async ({ page }) => {
      await page.goto(target.url);
      await expect(page.getByText('web', { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Hash' }).click();
      const result = page.getByTestId('hash-result');
      await expect(result).toContainText('WebCrypto');
      await expect(result).toContainText(DEFAULT_HASH);
    });

    test('switches theme at runtime', async ({ page }) => {
      await page.goto(target.url);
      const bodyBg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(await bodyBg()).toBe('rgb(255, 255, 255)');
      await page.getByRole('radio', { name: 'Dark' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      await expect.poll(bodyBg).toBe('rgb(13, 15, 38)');
    });

    test('follows the OS color scheme in Auto mode', async ({ browser }) => {
      const context = await browser.newContext({ colorScheme: 'dark' });
      const page = await context.newPage();
      await page.goto(target.url);
      await expect
        .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
        .toBe('rgb(13, 15, 38)');
      await context.close();
    });
  });
}

test('Next.js server-renders styled HTML (JavaScript disabled)', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4175');
  await expect(
    page.getByRole('heading', { level: 1, name: /^One interface\.\s*Every device\.$/ }),
  ).toBeVisible();
  expect(await primaryBackground(page)).toBe('rgb(79, 70, 229)');
  await context.close();
});
