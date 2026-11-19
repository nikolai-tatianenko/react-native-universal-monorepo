import { _electron as electron, expect, test } from '@playwright/test';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { DEFAULT_HASH } from './targets';

const appDir = resolve(import.meta.dirname, '../../desktop-electron');
const require = createRequire(resolve(appDir, 'package.json'));

function electronBinary(): string | undefined {
  try {
    const path = require('electron') as unknown as string;
    return existsSync(path) ? path : undefined;
  } catch {
    return undefined;
  }
}

const binary = electronBinary();

test.describe('Electron', () => {
  // The binary is downloaded by electron's install script (CI does this). It is
  // absent only where GitHub release downloads are blocked.
  test.skip(!binary, 'Electron binary not installed in this environment');

  test('launches, exposes the preload bridge and hashes over IPC', async () => {
    const app = await electron.launch({
      executablePath: binary,
      // CI containers and root users cannot use Chromium's setuid sandbox.
      args: ['--no-sandbox', resolve(appDir, 'out/main/index.js')],
    });
    try {
      const page = await app.firstWindow();
      await expect(page.getByText('Electron', { exact: true })).toBeVisible();
      await expect(page.getByText('electron', { exact: true })).toBeVisible();
      // contextIsolation + sandbox: no Node APIs leak into the renderer.
      expect(await page.evaluate(() => typeof (globalThis as { require?: unknown }).require)).toBe(
        'undefined',
      );

      await page.getByRole('button', { name: 'Hash' }).click();
      const result = page.getByTestId('hash-result');
      await expect(result).toContainText('Node crypto (Electron IPC)');
      await expect(result).toContainText(DEFAULT_HASH);
    } finally {
      await app.close();
    }
  });
});
