import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const exec = promisify(execFile);
const cli = fileURLToPath(new URL('./cli.ts', import.meta.url));
test('CLI emits JSON without terminal control codes or raw process commands', async () => {
  const { stdout, stderr } = await exec(process.execPath, [cli, '--json']);
  const data = JSON.parse(stdout) as { rows: { id: string; status: string; command?: string }[] };
  assert.equal(data.rows.length, 8);
  assert.ok(data.rows.some(({ id }) => id === 'web-vite'));
  assert.ok(data.rows.every(({ status }) => ['idle', 'running', 'unknown'].includes(status)));
  assert.ok(data.rows.every((row) => !('command' in row)));
  assert.equal(stderr, '');
});
test('one-shot and redirected output exit cleanly and help documents keys', async () => {
  for (const args of [[], ['--once']]) {
    const { stdout, stderr } = await exec(process.execPath, [cli, ...args]);
    assert.match(stdout, /workspace dashboard/);
    assert.match(stdout, /web-vite/);
    assert.equal(stderr, '');
  }
  const { stdout } = await exec(process.execPath, [cli, '--help']);
  assert.match(stdout, /q quit/);
  await assert.rejects(exec(process.execPath, [cli, '--invalid']), /Unknown option/);
});
