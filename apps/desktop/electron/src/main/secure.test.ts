import { createPublicKey, verify as nodeVerify } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fromBase64Url, verifySync } from '@universal-ds/native-secure/portable';
import vectorFile from '@universal-ds/native-secure/test/vectors.json';
import { createElectronSecure } from '@universal-ds/platform';
import type { SecureResult } from '@universal-ds/platform/electron';
import { createSecureHandlers, type StringEncryption } from './secure';

interface Vector {
  name: string;
  publicKey: string;
  payload: string;
  signature: string;
  valid: boolean;
}
const VECTORS = (vectorFile as { vectors: Vector[] }).vectors;
const PAYLOADS = ['universal-ds: hello', '', 'Привет, 世界 👋 — café'];

/**
 * Native verification with Node/OpenSSL, the same library the main process
 * signs with. Contract decoding stays strict (no padding, url alphabet only).
 */
function opensslVerify(publicKey: string, payload: string, signature: string): boolean {
  try {
    const point = fromBase64Url(publicKey);
    const sig = fromBase64Url(signature);
    if (point.length !== 65 || point[0] !== 0x04 || sig.length !== 64) return false;
    const key = createPublicKey({
      key: {
        kty: 'EC',
        crv: 'P-256',
        x: Buffer.from(point.subarray(1, 33)).toString('base64url'),
        y: Buffer.from(point.subarray(33)).toString('base64url'),
      },
      format: 'jwk',
    });
    return nodeVerify(
      'sha256',
      Buffer.from(payload, 'utf8'),
      { key, dsaEncoding: 'ieee-p1363' },
      sig,
    );
  } catch {
    return false;
  }
}

/** Reversible stand-in for safeStorage that leaves no plain text on disk. */
function fakeEncryption(available = true): StringEncryption {
  const flip = (bytes: Buffer) => Buffer.from(bytes.map((b) => b ^ 0x5a));
  return {
    isEncryptionAvailable: () => Promise.resolve(available),
    encryptString: (plainText) =>
      Promise.resolve(Buffer.concat([Buffer.from('v10'), flip(Buffer.from(plainText))])),
    decryptString: (encrypted) => {
      if (encrypted.subarray(0, 3).toString() !== 'v10')
        return Promise.reject(new Error('bad blob'));
      return Promise.resolve(flip(encrypted.subarray(3)).toString('utf8'));
    },
  };
}

function value<T>(result: SecureResult<T>): T {
  if (!result.ok) throw new Error(`${result.code}: ${result.message}`);
  return result.value;
}

function code(result: SecureResult<unknown>): string | undefined {
  return result.ok ? undefined : result.code;
}

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'uds-secure-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('shared vectors', () => {
  it('Node/OpenSSL verification gives the expected result for every vector', () => {
    expect(VECTORS.length).toBeGreaterThan(10);
    for (const v of VECTORS) {
      expect(opensslVerify(v.publicKey, v.payload, v.signature), v.name).toBe(v.valid);
    }
  });

  it('the renderer bridge verifies every vector with the expected result', async () => {
    const bridge = createElectronSecure(
      createSecureHandlers({ dir, encryption: fakeEncryption() }),
    );
    for (const v of VECTORS) {
      expect(await bridge.verify(v.publicKey, v.payload, v.signature), v.name).toBe(v.valid);
    }
  });
});

describe('main-process secure handlers', () => {
  it('creates a key, signs and verifies with both OpenSSL and the pure verifier', async () => {
    const secure = createSecureHandlers({ dir, encryption: fakeEncryption() });
    const key = value(await secure.createSigningKey('device', false));
    expect(key).toMatchObject({ alias: 'device', hardwareBacked: false });
    expect(key.publicKey).toHaveLength(87);
    expect(value(await secure.getPublicKey('device'))).toBe(key.publicKey);
    for (const payload of PAYLOADS) {
      const signature = value(await secure.sign('device', payload, null));
      expect(signature).toMatch(/^[A-Za-z0-9_-]{86}$/);
      expect(opensslVerify(key.publicKey, payload, signature)).toBe(true);
      expect(verifySync(key.publicKey, payload, signature)).toBe(true);
      expect(verifySync(key.publicKey, `${payload}x`, signature)).toBe(false);
    }
  });

  it('round-trips through the renderer bridge exactly as the app calls it', async () => {
    const api = createElectronSecure(createSecureHandlers({ dir, encryption: fakeEncryption() }));
    const key = await api.createSigningKey('app');
    const signature = await api.sign('app', 'login challenge', { prompt: 'Sign in' });
    expect(await api.verify(key.publicKey, 'login challenge', signature)).toBe(true);
    await expect(api.createSigningKey('app')).rejects.toMatchObject({ code: 'key_exists' });
    await expect(api.sign('nope', 'x')).rejects.toMatchObject({
      name: 'SecureError',
      code: 'not_found',
    });
    await api.vault.set('token', 'abc');
    expect(await api.vault.get('token')).toBe('abc');
  });

  it('persists keys and vault values across restarts', async () => {
    const first = createSecureHandlers({ dir, encryption: fakeEncryption() });
    const key = value(await first.createSigningKey('k', false));
    value(await first.vaultSet('session', 'secret', false));

    const second = createSecureHandlers({ dir, encryption: fakeEncryption() });
    expect(value(await second.getPublicKey('k'))).toBe(key.publicKey);
    expect(value(await second.vaultGet('session', null))).toBe('secret');
    const signature = value(await second.sign('k', 'restart', null));
    expect(opensslVerify(key.publicKey, 'restart', signature)).toBe(true);
  });

  it('never writes a private key or vault value in plain text', async () => {
    const secure = createSecureHandlers({ dir, encryption: fakeEncryption() });
    value(await secure.createSigningKey('k', false));
    value(await secure.vaultSet('v', 'plain secret', false));
    const keyFile = await readFile(join(dir, 'keys', 'k.json'), 'utf8');
    expect(keyFile).not.toContain('PRIVATE KEY');
    expect(await readFile(join(dir, 'vault', 'v.bin'), 'utf8')).not.toContain('plain secret');
  });

  it('never overwrites a key and reports missing ones', async () => {
    const secure = createSecureHandlers({ dir, encryption: fakeEncryption() });
    const key = value(await secure.createSigningKey('dup', false));
    expect(code(await secure.createSigningKey('dup', false))).toBe('key_exists');
    expect(value(await secure.getPublicKey('dup'))).toBe(key.publicKey);
    expect(code(await secure.sign('missing', 'x', null))).toBe('not_found');
    expect(value(await secure.getPublicKey('missing'))).toBeNull();
    expect(value(await secure.deleteKey('dup'))).toBe(true);
    expect(value(await secure.deleteKey('dup'))).toBe(false);
  });

  it('stores, replaces and deletes vault values', async () => {
    const secure = createSecureHandlers({ dir, encryption: fakeEncryption() });
    expect(value(await secure.vaultGet('t', null))).toBeNull();
    value(await secure.vaultSet('t', 'one 🔑', false));
    value(await secure.vaultSet('t', 'two', false));
    expect(value(await secure.vaultGet('t', null))).toBe('two');
    expect(value(await secure.vaultDelete('t'))).toBe(true);
    expect(value(await secure.vaultDelete('t'))).toBe(false);
  });

  it('rejects requireBiometry with biometry_unavailable and stores nothing', async () => {
    const secure = createSecureHandlers({ dir, encryption: fakeEncryption() });
    expect(code(await secure.createSigningKey('bio', true))).toBe('biometry_unavailable');
    expect(code(await secure.vaultSet('bio', 'x', true))).toBe('biometry_unavailable');
    expect(value(await secure.getPublicKey('bio'))).toBeNull();
    expect(value(await secure.vaultGet('bio', null))).toBeNull();
  });

  it('checks biometry before key_exists, like every runtime', async () => {
    const secure = createSecureHandlers({ dir, encryption: fakeEncryption() });
    expect(value(await secure.createSigningKey('dup', false))).toMatchObject({ alias: 'dup' });
    expect(code(await secure.createSigningKey('dup', true))).toBe('biometry_unavailable');
  });

  it('refuses to store secrets without OS-backed encryption', async () => {
    const secure = createSecureHandlers({ dir, encryption: fakeEncryption(false) });
    expect(code(await secure.createSigningKey('k', false))).toBe('unsupported');
    expect(code(await secure.vaultSet('v', 'x', false))).toBe('unsupported');
    expect(await readdir(dir)).toEqual([]);
  });

  it('validates every renderer argument', async () => {
    const secure = createSecureHandlers({ dir, encryption: fakeEncryption() });
    for (const result of [
      await secure.createSigningKey('../escape', false),
      await secure.createSigningKey({ alias: 'k' }, false),
      await secure.createSigningKey('k', 'yes'),
      await secure.sign('k', 42, null),
      await secure.vaultSet('a/b', 'x', false),
      await secure.vaultSet('k', 'x'.repeat(1_000_001), false),
      await secure.vaultGet('k', 7),
    ]) {
      expect(code(result)).toBe('internal');
    }
    expect(await readdir(dir)).toEqual([]);
  });

  it('reports software backing and no biometry', async () => {
    const secure = createSecureHandlers({ dir, encryption: fakeEncryption() });
    expect(value(await secure.getCapabilities())).toEqual({
      platform: 'electron',
      hardwareBacked: false,
      biometry: 'none',
    });
  });
});
