import { expect, test } from '@playwright/test';
import { STORYBOOK_URL } from './targets';

test.describe('Storybook', () => {
  test('renders a story with tokens', async ({ page }) => {
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=components-button--primary&viewMode=story`);
    const button = page.getByRole('button', { name: 'Button' });
    await expect(button).toBeVisible();
    expect(await button.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
      'rgb(79, 70, 229)',
    );
  });

  test('Introduction is a dark landing with live components and working links', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=introduction--docs&viewMode=docs`);
    const intro = page.getByTestId('intro');
    await expect(intro.getByRole('heading', { level: 1 })).toHaveText(
      /One interface\.\s*Every device\./,
    );
    expect(await intro.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
      'rgb(13, 15, 38)',
    );

    // The hero panel renders real library components in the dark theme.
    const preview = page.getByLabel('Live components preview');
    await expect(preview).toHaveAttribute('data-theme', 'dark');
    const sync = preview.getByRole('switch', { name: 'Sync across devices' });
    await expect(sync).toBeChecked();
    await sync.click();
    await expect(sync).not.toBeChecked();

    // Every "Start here" card opens a docs page that exists in this build.
    const index = (await (await page.request.get(`${STORYBOOK_URL}/index.json`)).json()) as {
      entries: Record<string, unknown>;
    };
    const cards = page.locator('.uds-intro__card');
    await expect(cards).toHaveCount(6);
    for (const href of await cards.evaluateAll((els) => els.map((a) => a.getAttribute('href')))) {
      const id = /path=\/docs\/(.+)$/.exec(href ?? '')?.[1];
      expect(id && index.entries[id], href ?? '').toBeTruthy();
    }
    expect(errors).toEqual([]);
  });

  test('Canvas board shows every story in light and dark', async ({ page }) => {
    // The board shows "0 stories" until its index.json fetch resolves. Hold that response back a
    // little so the test always meets the loading state and must wait for the real count.
    await page.route('**/index.json', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.continue();
    });
    await page.goto(`${STORYBOOK_URL}/?path=/story/components-button--primary`);
    await page.getByRole('tab', { name: 'Canvas board' }).click();
    const board = page.getByTestId('canvas-board');
    await expect(board).toBeVisible();

    const countLabel = page.getByTestId('canvas-count');
    await expect(countLabel).toHaveText(/^[1-9]\d* stories/);
    const count = await countLabel.textContent();
    const stories = Number(/(\d+) stories/.exec(count ?? '')?.[1]);
    expect(stories).toBeGreaterThan(15);
    await expect(board.locator('iframe')).toHaveCount(stories * 2);

    await page.getByLabel('Filter stories').fill('switch');
    await expect(page.getByTestId('canvas-count')).toHaveText('3 stories × 2 themes');

    const dark = page.locator('iframe[data-theme=dark]').first().contentFrame();
    await expect(dark.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(dark.getByRole('switch')).toBeVisible();
  });
});
