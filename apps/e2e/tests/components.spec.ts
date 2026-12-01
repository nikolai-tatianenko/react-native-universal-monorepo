import { expect, test, type Locator, type Page } from '@playwright/test';
import { STORYBOOK_URL } from './targets';

/** Toast, Dialog and Tabs in a real browser (Storybook build, react-native-web). */

async function story(page: Page, id: string, theme: 'light' | 'dark' = 'light') {
  await page.goto(`${STORYBOOK_URL}/iframe.html?id=${id}&viewMode=story&globals=theme:${theme}`);
  // The theme decorator sets data-theme after the first render.
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

const background = (locator: Locator) =>
  locator.evaluate((el) => getComputedStyle(el).backgroundColor);

const trackErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};

test.describe('Toast', () => {
  test('announces in a polite live region, pauses on hover, then auto-dismisses', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.clock.install();
    await story(page, 'components-toast--live');

    const region = page.getByRole('status', { name: 'Notifications' });
    await expect(region).toHaveAttribute('aria-live', 'polite');

    await page.getByRole('button', { name: 'Danger' }).click();
    const item = region.getByText('Could not save');
    await expect(item).toBeVisible();
    await expect
      .poll(() => background(region.locator('[data-testid^="toast-"]').first()))
      .toBe('rgb(220, 38, 38)');

    await item.hover();
    await page.clock.runFor(10_000);
    await expect(item).toBeVisible();

    await page.mouse.move(0, 0);
    await page.clock.runFor(5_000);
    await expect(item).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('closes from the dismiss button', async ({ page }) => {
    await story(page, 'components-toast--live');
    await page.getByRole('button', { name: 'Success' }).click();
    const region = page.getByRole('status', { name: 'Notifications' });
    await expect(region.getByText('Saved')).toBeVisible();
    await region.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(region.getByText('Saved')).toBeHidden();
  });

  test('uses the dark theme tokens', async ({ page }) => {
    await story(page, 'components-toast--variants', 'dark');
    const title = page.getByText('Changes saved');
    await expect(title).toBeVisible();
    // --uds-card-foreground (dark) on the default variant.
    await expect
      .poll(() => title.evaluate((el) => getComputedStyle(el).color))
      .toBe('rgb(241, 242, 251)');
  });
});

test.describe('Dialog', () => {
  test('traps focus, closes on Escape and returns focus to the trigger', async ({ page }) => {
    const errors = trackErrors(page);
    await story(page, 'components-dialog--default');
    const trigger = page.getByRole('button', { name: 'Edit profile' });
    await trigger.click();

    const dialog = page.getByRole('dialog', { name: 'Edit profile' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog).toHaveAccessibleDescription('Changes are visible to your team.');

    const name = dialog.getByRole('textbox');
    await expect(name).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(name).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('closes when the backdrop is clicked', async ({ page }) => {
    await story(page, 'components-dialog--open');
    const dialog = page.getByRole('dialog', { name: 'Edit profile' });
    await expect(dialog).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
  });

  test('renders the panel with theme tokens in light and dark', async ({ page }) => {
    for (const [theme, card] of [
      ['light', 'rgb(255, 255, 255)'],
      ['dark', 'rgb(23, 26, 56)'],
    ] as const) {
      await story(page, 'components-dialog--destructive', theme);
      const title = page.getByRole('heading', { name: 'Delete this project?' });
      await expect(title).toBeVisible();
      const panel = page.getByRole('dialog').locator('div.bg-card');
      await expect.poll(() => background(panel)).toBe(card);
    }
  });
});

test.describe('Tabs', () => {
  test('arrow keys, Home and End move focus and selection', async ({ page }) => {
    const errors = trackErrors(page);
    await story(page, 'components-tabs--default');
    const tab = (name: string) => page.getByRole('tab', { name });
    await expect(page.getByRole('tablist', { name: 'Workspace' })).toBeVisible();
    await expect(tab('Overview')).toHaveAttribute('aria-selected', 'true');

    await tab('Overview').focus();
    await page.keyboard.press('ArrowRight');
    await expect(tab('Members')).toBeFocused();
    await expect(tab('Members')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel', { name: 'Members' })).toHaveText(
      'People who can open this workspace.',
    );

    await page.keyboard.press('End');
    await expect(tab('Settings')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(tab('Overview')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(tab('Settings')).toBeFocused();
    await page.keyboard.press('Home');
    await expect(tab('Overview')).toBeFocused();

    // One Tab stop for the whole list: Tab goes on to the panel.
    await page.keyboard.press('Tab');
    await expect(page.getByRole('tabpanel', { name: 'Overview' })).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('highlights the selected tab with theme tokens in dark mode', async ({ page }) => {
    await story(page, 'components-tabs--default', 'dark');
    // --uds-background (dark) behind the selected tab, --uds-muted behind the list.
    await expect(page.getByRole('tab', { name: 'Overview' })).toBeVisible();
    await expect
      .poll(() => background(page.getByRole('tab', { name: 'Overview' })))
      .toBe('rgb(13, 15, 38)');
    await expect.poll(() => background(page.getByRole('tablist'))).toBe('rgb(37, 41, 77)');
  });
});
