import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { createCacheServer } from './server.ts';

async function withServer(fn: (base: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), 'nx-cache-'));
  const server = createCacheServer({ storageDir: dir, readTokens: ['r'], writeTokens: ['w'] });
  await new Promise<void>((done) => server.listen(0, done));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
}

const auth = (t: string) => ({ authorization: `Bearer ${t}` });

test('rejects requests without a token', () =>
  withServer(async (base) => {
    assert.equal((await fetch(`${base}/v1/cache/abc`)).status, 401);
  }));

test('read token cannot write, write token can, entries are immutable', () =>
  withServer(async (base) => {
    const body = new Uint8Array([1, 2, 3]);
    const put = (t: string) =>
      fetch(`${base}/v1/cache/abc123`, { method: 'PUT', headers: auth(t), body });

    assert.equal((await put('r')).status, 403);
    assert.equal((await fetch(`${base}/v1/cache/abc123`, { headers: auth('r') })).status, 404);
    assert.equal((await put('w')).status, 200);
    assert.equal((await put('w')).status, 409);

    const res = await fetch(`${base}/v1/cache/abc123`, { headers: auth('r') });
    assert.equal(res.status, 200);
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), body);
  }));

test('rejects path traversal hashes', () =>
  withServer(async (base) => {
    const res = await fetch(`${base}/v1/cache/..%2F..%2Fetc`, { headers: auth('r') });
    assert.equal(res.status, 400);
  }));
