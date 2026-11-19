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

  test('Canvas board shows every story in light and dark', async ({ page }) => {
    await page.goto(`${STORYBOOK_URL}/?path=/story/components-button--primary`);
    await page.getByRole('tab', { name: 'Canvas board' }).click();
    const board = page.getByTestId('canvas-board');
    await expect(board).toBeVisible();

    const count = await page.getByTestId('canvas-count').textContent();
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
