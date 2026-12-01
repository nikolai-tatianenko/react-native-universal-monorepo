import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createElement as h } from 'react';
import { renderToString } from 'ink';
import { DashboardView } from './view.ts';
import type { Snapshot } from './monitor.ts';

const fixture: Snapshot = {
  warnings: ['Process inspection incomplete on this host.'],
  rows: [
    {
      id: 'web-vite',
      directory: '/repo/apps/web/vite',
      target: 'dev',
      port: 5173,
      status: 'running',
      pids: [123],
      portOpen: true,
    },
    {
      id: 'web-next',
      directory: '/repo/apps/web/next',
      target: 'dev',
      port: 3000,
      status: 'idle',
      pids: [],
      portOpen: true,
    },
    {
      id: 'mobile',
      directory: '/repo/apps/mobile/expo',
      target: 'start',
      port: 8081,
      status: 'unknown',
      pids: [],
      portOpen: false,
    },
  ],
};

function capture(data: Snapshot, onlyRunning = false): string {
  return renderToString(h(DashboardView, { data, onlyRunning }), { columns: 100 });
}

test('terminal baseline shows running, idle with occupied port, unknown and warning', async () => {
  const actual = capture(fixture);
  const expected = await readFile(new URL('./fixtures/dashboard.txt', import.meta.url), 'utf8');
  assert.equal(actual, expected);
});
test('running filter keeps selected details and empty state is explicit', () => {
  const filtered = capture(fixture, true);
  assert.match(filtered, /web-vite/);
  assert.doesNotMatch(filtered, /web-next/);
  assert.match(filtered, /PID 123/);
  const empty = capture({ rows: [], warnings: [] }, true);
  assert.match(empty, /No running projects detected/);
  assert.doesNotMatch(empty, /PID/);
});
