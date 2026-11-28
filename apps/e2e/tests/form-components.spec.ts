import { expect, test, type Page } from '@playwright/test';
import { STORYBOOK_URL } from './targets';

/** Select, Tooltip, Text Field and Checkbox in a real browser (Storybook build). */
const story = async (page: Page, id: string, theme: 'light' | 'dark' = 'light') => {
  await page.goto(`${STORYBOOK_URL}/iframe.html?id=${id}&viewMode=story&globals=theme:${theme}`);
  // The theme decorator sets data-theme after the first render; wait for it before reading colors.
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
};

const background = (page: Page, role: 'listbox' | 'tooltip') =>
  page.getByRole(role).evaluate((el) => getComputedStyle(el).backgroundColor);

test.describe('Form components', () => {
  test('Select: keyboard opens a listbox, skips disabled options, selects and restores focus', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await story(page, 'components-select--default');

    const trigger = page.getByRole('combobox', { name: 'Fruit' });
    await expect(trigger).toHaveText(/Pick a fruit/);
    await page.keyboard.press('Tab');
    await expect(trigger).toBeFocused();

    await page.keyboard.press('ArrowDown');
    const listbox = page.getByRole('listbox', { name: 'Fruit' });
    await expect(listbox).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('option', { name: 'Apple' })).toBeFocused();

    // Banana, then Cherry is disabled and skipped, then Mango.
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('option', { name: 'Mango' })).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(listbox).toBeHidden();
    await expect(trigger).toHaveText(/Mango/);
    await expect(trigger).toBeFocused();

    // Escape closes without changing the value.
    await page.keyboard.press('Space');
    await expect(page.getByRole('option', { name: 'Mango' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page.keyboard.press('Escape');
    await expect(listbox).toBeHidden();
    await expect(trigger).toHaveText(/Mango/);
    expect(errors).toEqual([]);
  });

  test('Select: pointer selection and the popup follows the theme', async ({ page }) => {
    await story(page, 'components-select--default');
    await page.getByRole('combobox', { name: 'Fruit' }).click();
    const light = await background(page, 'listbox');
    await page.getByRole('option', { name: 'Banana' }).click();
    await expect(page.getByRole('combobox')).toHaveText(/Banana/);

    await story(page, 'components-select--default', 'dark');
    await page.getByRole('combobox', { name: 'Fruit' }).click();
    const dark = await background(page, 'listbox');
    expect(dark).not.toBe(light);
    expect(dark).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('Tooltip (WCAG 1.4.13): the pointer can move onto the bubble, which stays until it leaves', async ({
    page,
  }) => {
    await story(page, 'components-tooltip--default');
    const trigger = page.getByRole('button', { name: 'Copy link' });
    await trigger.hover();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toBeVisible();

    const from = await trigger.boundingBox();
    const to = await tooltip.boundingBox();
    if (!from || !to) throw new Error('No layout for the trigger or the tooltip');
    // Across the gap between them, as a hand on a mouse would.
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
    const onBubble = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x ?? 0, y ?? 0)?.closest('[role="tooltip"]') !== null,
      [to.x + to.width / 2, to.y + to.height / 2],
    );
    expect(onBubble, 'the bubble receives the pointer').toBe(true);
    await page.waitForTimeout(600);
    await expect(tooltip).toBeVisible();

    await page.mouse.move(from.x + from.width / 2, from.y + from.height + 200, { steps: 4 });
    await expect(tooltip).toHaveCount(0);
  });

  test('Tooltip: shows on hover and keyboard focus, describes the trigger, hides on Escape', async ({
    page,
  }) => {
    await story(page, 'components-tooltip--default');
    const trigger = page.getByRole('button', { name: 'Copy link' });
    await expect(page.getByRole('tooltip')).toHaveCount(0);

    await trigger.hover();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toHaveText('Copy the link to your clipboard');
    await expect(trigger).toHaveAccessibleDescription('Copy the link to your clipboard');
    await page.mouse.move(0, 0);
    await expect(tooltip).toHaveCount(0);

    await page.keyboard.press('Tab');
    await expect(trigger).toBeFocused();
    await expect(tooltip).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tooltip).toHaveCount(0);

    await story(page, 'components-tooltip--open', 'dark');
    const darkBg = await background(page, 'tooltip');
    await story(page, 'components-tooltip--open');
    expect(await background(page, 'tooltip')).not.toBe(darkBg);
  });

  test('Text Field: label, error description and invalid state reach the DOM', async ({ page }) => {
    await story(page, 'components-text-field--with-error');
    const input = page.getByRole('textbox', { name: 'Email' });
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAccessibleDescription('Enter a valid email address.');

    await page.getByText('Email', { exact: true }).click();
    await expect(input).toBeFocused();
    await input.fill('me@example.com');
    await expect(input).toHaveValue('me@example.com');
  });

  test('Checkbox: Tab focuses it, Space and Enter toggle it', async ({ page }) => {
    await story(page, 'components-checkbox--unchecked');
    const box = page.getByRole('checkbox', { name: 'Accept the terms' });
    await expect(box).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(box).toBeFocused();
    await page.keyboard.press('Space');
    await expect(box).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Enter');
    await expect(box).toHaveAttribute('aria-checked', 'false');
    await box.click();
    await expect(box).toHaveAttribute('aria-checked', 'true');
  });

  test('Canvas board renders the new components in both themes', async ({ page }) => {
    await page.goto(`${STORYBOOK_URL}/?path=/story/components-tooltip--default`);
    await page.getByRole('tab', { name: 'Canvas board' }).click();
    await page.getByLabel('Filter stories').fill('tooltip');
    await expect(page.getByTestId('canvas-count')).toHaveText('3 stories × 2 themes');
    const dark = page.locator('iframe[data-theme=dark]').last().contentFrame();
    await expect(dark.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(dark.getByRole('tooltip')).toBeVisible();

    for (const [filter, role] of [
      ['select', 'combobox'],
      ['checkbox', 'checkbox'],
      ['text field', 'textbox'],
    ] as const) {
      await page.getByLabel('Filter stories').fill(filter);
      const frame = page.locator('iframe[data-theme=dark]').first().contentFrame();
      await expect(frame.getByRole(role).first()).toBeVisible();
    }
  });
});
