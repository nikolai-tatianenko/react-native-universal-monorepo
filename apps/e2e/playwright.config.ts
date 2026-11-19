import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against production builds of every web-family target.
 * Builds come from Nx (`nx run e2e:e2e` depends on them); servers start here.
 */
const servers = [
  {
    name: 'vite',
    cwd: '../web-vite',
    command: 'pnpm exec vite preview --port 4173 --strictPort --host 127.0.0.1',
    port: 4173,
  },
  {
    name: 'rsbuild',
    cwd: '../web-rsbuild',
    command: 'pnpm exec rsbuild preview --port 4174 --host 127.0.0.1',
    port: 4174,
  },
  {
    name: 'next',
    cwd: '../web-next',
    command: 'pnpm exec next start --port 4175 --hostname 127.0.0.1',
    port: 4175,
  },
  {
    name: 'expo-web',
    cwd: '.',
    command: 'node serve-static.mjs ../mobile/dist 4176 --spa',
    port: 4176,
  },
  {
    name: 'storybook',
    cwd: '.',
    command: 'node serve-static.mjs ../storybook/storybook-static 4177',
    port: 4177,
  },
] as const;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // The JSON report feeds QualityGate findings (file, line, message).
  reporter: [['list'], ['json', { outputFile: 'playwright-report/report.json' }]],
  use: { trace: 'off', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: servers.map((s) => ({
    command: s.command,
    cwd: s.cwd,
    url: `http://127.0.0.1:${String(s.port)}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { NEXT_TELEMETRY_DISABLED: '1' },
  })),
});
