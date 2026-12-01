import { chromium, expect, test } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const EXTENSION = resolve(import.meta.dirname, '../../browser/extension/.output/chrome-mv3');

test('browser extension popup renders the shared screen', async () => {
  const userDataDir = await mkdtemp(join(tmpdir(), 'universal-ds-ext-'));
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: 'chromium',
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  try {
    // MV3 extensions expose their id through the service worker or, for a
    // popup-only extension, through chrome://extensions.
    const page = await context.newPage();
    await page.goto('chrome://extensions');
    const id = await page.evaluate(async () => {
      const mgmt = (
        chrome as unknown as { management: { getAll(): Promise<{ id: string; name: string }[]> } }
      ).management;
      const all = await mgmt.getAll();
      return all.find((e) => e.name === 'universal-ds')?.id;
    });
    expect(id).toBeTruthy();

    await page.goto(`chrome-extension://${String(id)}/popup.html`);
    await expect(
      page.getByRole('heading', { level: 1, name: /^One interface\.\s*Every device\.$/ }),
    ).toBeVisible();
    await expect(page.getByText('Extension', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Hash' }).click();
    await expect(page.getByTestId('hash-result')).toContainText('WebCrypto');
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});
