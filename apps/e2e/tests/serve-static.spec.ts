import { spawn } from 'node:child_process';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';

async function freePort() {
  const probe = createServer();
  await new Promise<void>((done) => probe.listen(0, '127.0.0.1', done));
  const { port } = probe.address() as AddressInfo;
  await new Promise((done) => probe.close(done));
  return port;
}

test('the static server survives bad URLs and stays inside its folder', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'serve-static-'));
  await mkdir(join(dir, 'dist'));
  await mkdir(join(dir, 'dist-private'));
  await writeFile(join(dir, 'dist/index.html'), 'public');
  await writeFile(join(dir, 'dist-private/secret.txt'), 'secret');

  const port = await freePort();
  const script = resolve(import.meta.dirname, '../serve-static.mjs');
  const server = spawn(process.execPath, [script, join(dir, 'dist'), String(port), '--spa']);
  const status = (path: string) =>
    fetch(`http://127.0.0.1:${String(port)}${path}`).then(
      (res) => res.status,
      () => 'no answer',
    );

  try {
    await expect.poll(() => status('/')).toBe(200);
    // Shares the folder's name as a prefix, so a plain startsWith let it through.
    expect(await status('/..%2Fdist-private%2Fsecret.txt')).toBe(403);
    expect(await status('/%zz')).toBe(400);
    expect(await status('/%00')).toBe(400);
    expect(await status('/')).toBe(200);

    const locked = join(dir, 'dist/locked.js');
    await writeFile(locked, 'x');
    await chmod(locked, 0);
    await status('/locked.js');
    expect(await status('/')).toBe(200);

    // dist being rebuilt: no index to fall back to.
    await rm(join(dir, 'dist/index.html'));
    expect(await status('/')).toBe(404);
    expect(await status('/still-alive')).toBe(404);
  } finally {
    server.kill();
    await rm(dir, { recursive: true, force: true });
  }
});
