import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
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

test('a malformed escape is a 400 and the server survives', () =>
  withServer(async (base) => {
    assert.equal((await fetch(`${base}/v1/cache/%zz`)).status, 400);
    assert.equal((await fetch(`${base}/health`)).status, 200);
  }));

test('an encoded hash is not decoded', () =>
  withServer(async (base) => {
    assert.equal((await fetch(`${base}/v1/cache/%61bc`, { headers: auth('r') })).status, 400);
  }));

test('concurrent writes of one hash store exactly one artifact', () =>
  withServer(async (base) => {
    for (let round = 0; round < 10; round++) {
      const url = `${base}/v1/cache/race${String(round)}`;
      const results = await Promise.all(
        Array.from({ length: 12 }, async (_, i) => {
          const body = new Uint8Array(64 * 1024).fill(i);
          return {
            i,
            status: (await fetch(url, { method: 'PUT', headers: auth('w'), body })).status,
          };
        }),
      );
      const won = results.filter(({ status }) => status === 200);
      assert.equal(won.length, 1);
      assert.equal(results.filter(({ status }) => status === 409).length, 11);
      const stored = new Uint8Array(await (await fetch(url, { headers: auth('r') })).arrayBuffer());
      assert.deepEqual(stored, new Uint8Array(64 * 1024).fill(won[0]?.i ?? -1));
    }
  }));

test('a failure inside the error handler is a 500, not a crash', async () => {
  let calls = 0;
  const server = createCacheServer({
    // A file where a directory is needed, so every write fails.
    storageDir: fileURLToPath(import.meta.url),
    readTokens: [],
    writeTokens: ['w'],
    log: () => {
      if (calls++ === 0) throw new Error('log sink failed');
    },
  });
  await new Promise<void>((done) => server.listen(0, done));
  try {
    const { port } = server.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${String(port)}/v1/cache/abc`, {
      method: 'PUT',
      headers: auth('w'),
      body: 'x',
    });
    assert.equal(res.status, 500);
  } finally {
    server.close();
  }
});
