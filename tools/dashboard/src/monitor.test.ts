import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { belongs, discover, parseCwds, parseProcesses, probe } from './monitor.ts';

test('discovery walks the group folders, uses app scripts and Nx ids, skips test-only projects', async () => {
  const root = await mkdtemp(join(tmpdir(), 'uds-dashboard-'));
  try {
    for (const [name, manifest] of Object.entries({
      'web/vite': { nx: { name: 'web-vite' }, scripts: { dev: 'vite' } },
      e2e: { scripts: { test: 'playwright test' } },
      'desktop/tauri': { scripts: { dev: 'vite', 'app:dev': 'tauri dev' } },
    })) {
      await mkdir(join(root, 'apps', name), { recursive: true });
      await writeFile(join(root, 'apps', name, 'package.json'), JSON.stringify(manifest));
    }
    const result = await discover(root);
    assert.deepEqual(
      result.map(({ id, target, port }) => ({ id, target, port })),
      [
        { id: 'tauri', target: 'app:dev', port: undefined },
        { id: 'web-vite', target: 'dev', port: 5173 },
      ],
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test('process ownership requires an app directory boundary and runtime command', () => {
  const project = { id: 'web-vite', directory: '/repo/apps/web/vite', target: 'dev' };
  const matches = (cwd: string, command: string) => belongs(project, { pid: 12, cwd, command });
  assert.equal(matches('/repo/apps/web/vite', 'node /repo/node_modules/vite/bin/vite.js'), true);
  assert.equal(matches('/repo/apps/web/vite/subfolder', 'node vite'), true);
  assert.equal(matches('/repo/apps/web/vite-other', 'node vite'), false);
  assert.equal(matches('/other/apps/web/vite', 'node vite'), false);
  assert.equal(matches(project.directory, 'node vite build'), false);
  assert.equal(matches(project.directory, 'node vitest run'), false);
  assert.equal(matches(project.directory, 'node unrelated.js'), false);
  assert.equal(matches(project.directory, '/toolchain/rustc --crate-name tauri'), false);
  assert.equal(matches(project.directory, '/usr/bin/node /tools/vite/bin/vite.js build'), false);
});
test('OS output parsers preserve cwd paths with spaces and skip malformed rows', () => {
  assert.deepEqual(parseProcesses('  12 node vite\ninvalid\n  99 electron app\n'), [
    { pid: 12, command: 'node vite' },
    { pid: 99, command: 'electron app' },
  ]);
  assert.deepEqual(
    [...parseCwds('p12\nfcwd\nn/repo with spaces/app\np99\nfcwd\nn/other\n')],
    [
      [12, '/repo with spaces/app'],
      [99, '/other'],
    ],
  );
});
test('port probe detects listeners and observes shutdown', async () => {
  const server = createServer();
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  try {
    assert.equal(await probe(address.port), true);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
  assert.equal(await probe(address.port), false);
});
