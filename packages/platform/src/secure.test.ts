import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import {
  SecureError,
  fromBase64Url,
  isSecureError,
  verifySync,
  type SecureApi,
} from '@universal-ds/native-secure/portable';
import vectorFile from '@universal-ds/native-secure/test/vectors.json';
import { createElectronSecure } from './electron';
import type { ElectronSecureApi, SecureResult } from './electron-contract';
import { createIndexedDbSecureStore, createMemorySecureStore, createWebSecure } from './secure-web';
import { createTauriSecure } from './tauri';

interface Vector {
  name: string;
  publicKey: string;
  payload: string;
  signature: string;
  valid: boolean;
}
const VECTORS = (vectorFile as { vectors: Vector[] }).vectors;
const PAYLOADS = ['universal-ds: hello', '', 'Привет, 世界 👋 — café'];

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected a rejection');
}

async function expectCode(promise: Promise<unknown>, code: string) {
  const error = await rejection(promise);
  expect(isSecureError(error)).toBe(true);
  expect((error as SecureError).code).toBe(code);
}

/**
 * Contract behaviour every bridge must show, given a working backend. For the
 * Electron and Tauri bridges the backend is a web-backed fake, so those runs
 * test the transport (envelopes, argument shapes, error mapping), not the real
 * main-process handlers (apps/desktop/electron/src/main/secure.test.ts) or the
 * Rust commands (secure.rs `cargo test`).
 */
function contractSuite(label: string, make: () => SecureApi) {
  describe(`${label}: contract`, () => {
    it('verifies every shared vector with the expected result', async () => {
      const api = make();
      expect(VECTORS.length).toBeGreaterThan(10);
      for (const v of VECTORS) {
        expect(await api.verify(v.publicKey, v.payload, v.signature), v.name).toBe(v.valid);
      }
    });

    it('creates a key, signs and verifies (ASCII, empty and non-ASCII payloads)', async () => {
      const api = make();
      const key = await api.createSigningKey('round-trip');
      expect(key).toMatchObject({ alias: 'round-trip', hardwareBacked: false });
      expect(key.publicKey).toHaveLength(87);
      expect(fromBase64Url(key.publicKey)[0]).toBe(0x04);
      expect(await api.getPublicKey('round-trip')).toBe(key.publicKey);
      for (const payload of PAYLOADS) {
        const signature = await api.sign('round-trip', payload);
        expect(signature).toMatch(/^[A-Za-z0-9_-]{86}$/);
        expect(fromBase64Url(signature)).toHaveLength(64);
        expect(await api.verify(key.publicKey, payload, signature)).toBe(true);
        expect(verifySync(key.publicKey, payload, signature)).toBe(true);
        expect(await api.verify(key.publicKey, `${payload}!`, signature)).toBe(false);
      }
    });

    it('never overwrites a key and reports missing ones', async () => {
      const api = make();
      await api.createSigningKey('dup');
      await expectCode(api.createSigningKey('dup'), 'key_exists');
      await expectCode(api.sign('missing', 'x'), 'not_found');
      expect(await api.getPublicKey('missing')).toBeNull();
      expect(await api.deleteKey('dup')).toBe(true);
      expect(await api.deleteKey('dup')).toBe(false);
      expect(await api.getPublicKey('dup')).toBeNull();
    });

    it('stores, replaces and deletes vault values', async () => {
      const api = make();
      expect(await api.vault.get('token')).toBeNull();
      await api.vault.set('token', 'secret 🔑');
      expect(await api.vault.get('token')).toBe('secret 🔑');
      await api.vault.set('token', '');
      expect(await api.vault.get('token')).toBe('');
      expect(await api.vault.delete('token')).toBe(true);
      expect(await api.vault.delete('token')).toBe(false);
      expect(await api.vault.get('token')).toBeNull();
    });

    it('rejects requireBiometry honestly instead of storing unprotected items', async () => {
      const api = make();
      await expectCode(
        api.createSigningKey('bio', { requireBiometry: true }),
        'biometry_unavailable',
      );
      await expectCode(
        api.vault.set('bio', 'v', { requireBiometry: true }),
        'biometry_unavailable',
      );
      expect(await api.getPublicKey('bio')).toBeNull();
      expect(await api.vault.get('bio')).toBeNull();
    });

    it('checks biometry before key_exists, like every runtime', async () => {
      const api = make();
      await api.createSigningKey('dup-bio');
      await expectCode(
        api.createSigningKey('dup-bio', { requireBiometry: true }),
        'biometry_unavailable',
      );
    });

    it('rejects bad names with a TypeError before any I/O', async () => {
      const api = make();
      await expect(api.createSigningKey('../etc')).rejects.toBeInstanceOf(TypeError);
      await expect(api.sign('', 'x')).rejects.toBeInstanceOf(TypeError);
      await expect(api.vault.set('a b', 'x')).rejects.toBeInstanceOf(TypeError);
      await expect(api.vault.get('x'.repeat(129))).rejects.toBeInstanceOf(TypeError);
    });

    it('reports software backing and no biometry', async () => {
      expect(await make().getCapabilities()).toMatchObject({
        hardwareBacked: false,
        biometry: 'none',
      });
    });
  });
}

// ------------------------------------------------------------------- web ---

contractSuite('web (memory store)', () => createWebSecure({ store: createMemorySecureStore() }));
contractSuite('web (IndexedDB)', () =>
  createWebSecure({ store: createIndexedDbSecureStore(new IDBFactory()) }),
);

describe('web secure', () => {
  it('persists non-extractable keys across instances sharing IndexedDB', async () => {
    const factory = new IDBFactory();
    const first = createWebSecure({ store: createIndexedDbSecureStore(factory) });
    const key = await first.createSigningKey('device');
    await first.vault.set('session', 'abc');

    const second = createWebSecure({ store: createIndexedDbSecureStore(factory) });
    expect(await second.getPublicKey('device')).toBe(key.publicKey);
    expect(await second.vault.get('session')).toBe('abc');
    const signature = await second.sign('device', 'after reload');
    expect(verifySync(key.publicKey, 'after reload', signature)).toBe(true);
  });

  it('keeps private keys non-extractable and vault values encrypted at rest', async () => {
    const store = createMemorySecureStore();
    const api = createWebSecure({ store });
    await api.createSigningKey('k');
    await api.vault.set('v', 'plain secret');
    const record = (await store.get('keys', 'k')) as { privateKey: CryptoKey };
    expect(record.privateKey.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('pkcs8', record.privateKey)).rejects.toThrow();
    const stored = (await store.get('vault', 'v')) as { data: Uint8Array };
    expect(new TextDecoder().decode(stored.data)).not.toContain('plain secret');
  });

  it('binds vault ciphertext to its key name', async () => {
    const store = createMemorySecureStore();
    const api = createWebSecure({ store });
    await api.vault.set('a', 'value-a');
    await store.put('vault', 'b', await store.get('vault', 'a'));
    await expectCode(api.vault.get('b'), 'internal');
  });

  it('rejects unsupported without WebCrypto or IndexedDB, but still verifies', async () => {
    const noCrypto = createWebSecure({ crypto: {} as Crypto, store: createMemorySecureStore() });
    await expectCode(noCrypto.createSigningKey('k'), 'unsupported');
    const noIdb = createWebSecure();
    await expectCode(noIdb.vault.get('k'), 'unsupported');
    const v = VECTORS[0]!;
    expect(await noIdb.verify(v.publicKey, v.payload, v.signature)).toBe(v.valid);
  });
});

// -------------------------------------------------------------- electron ---

/** An in-memory stand-in for the main-process handlers, answering in envelopes. */
function fakeElectronMain(): ElectronSecureApi {
  const web = createWebSecure({ store: createMemorySecureStore() });
  const wrap = async <T>(run: () => Promise<T>): Promise<SecureResult<T>> => {
    try {
      return { ok: true, value: await run() };
    } catch (error) {
      const e = error as SecureError;
      return { ok: false, code: e.code, message: e.message };
    }
  };
  return {
    getCapabilities: () =>
      wrap(async () => ({ ...(await web.getCapabilities()), platform: 'electron' })),
    createSigningKey: (alias, requireBiometry) =>
      wrap(() => web.createSigningKey(alias, { requireBiometry })),
    getPublicKey: (alias) => wrap(() => web.getPublicKey(alias)),
    sign: (alias, payload) => wrap(() => web.sign(alias, payload)),
    deleteKey: (alias) => wrap(() => web.deleteKey(alias)),
    vaultSet: (key, value, requireBiometry) =>
      wrap(async () => {
        await web.vault.set(key, value, { requireBiometry });
        return null;
      }),
    vaultGet: (key) => wrap(() => web.vault.get(key)),
    vaultDelete: (key) => wrap(() => web.vault.delete(key)),
  };
}

contractSuite('electron bridge transport (web-backed fake main)', () =>
  createElectronSecure(fakeElectronMain()),
);

describe('electron secure bridge', () => {
  it('turns envelopes back into SecureError with the same code', async () => {
    const main = fakeElectronMain();
    const sign = vi.fn().mockResolvedValue({ ok: false, code: 'auth_failed', message: 'nope' });
    main.sign = sign;
    const error = await rejection(createElectronSecure(main).sign('k', 'x', { prompt: 'Why' }));
    expect(error).toBeInstanceOf(SecureError);
    expect(error).toMatchObject({ code: 'auth_failed', message: 'nope' });
    expect(sign).toHaveBeenCalledWith('k', 'x', 'Why');
  });

  it('maps IPC failures to internal and a missing preload API to unsupported', async () => {
    const main = fakeElectronMain();
    main.vaultGet = vi.fn().mockRejectedValue(new Error('Error invoking remote method'));
    await expectCode(createElectronSecure(main).vault.get('k'), 'internal');
    await expectCode(createElectronSecure(undefined).getCapabilities(), 'unsupported');
  });

  it('validates names before crossing IPC', async () => {
    const main = fakeElectronMain();
    const createSigningKey = vi.fn();
    main.createSigningKey = createSigningKey;
    await expect(createElectronSecure(main).createSigningKey('a/b')).rejects.toBeInstanceOf(
      TypeError,
    );
    expect(createSigningKey).not.toHaveBeenCalled();
  });
});

// ----------------------------------------------------------------- tauri ---

/** Simulates the Rust commands, rejecting like Tauri does with `{ code, message }`. */
function fakeTauri() {
  const web = createWebSecure({ store: createMemorySecureStore() });
  const commands: Record<string, (a: Record<string, unknown>) => Promise<unknown>> = {
    secure_capabilities: async () => ({ ...(await web.getCapabilities()), platform: 'tauri' }),
    secure_create_key: (a) =>
      web.createSigningKey(a.alias as string, { requireBiometry: a.requireBiometry as boolean }),
    secure_public_key: (a) => web.getPublicKey(a.alias as string),
    secure_sign: (a) => web.sign(a.alias as string, a.payload as string),
    secure_delete_key: (a) => web.deleteKey(a.alias as string),
    secure_vault_set: async (a) => {
      await web.vault.set(a.key as string, a.value as string, {
        requireBiometry: a.requireBiometry as boolean,
      });
      return null;
    },
    secure_vault_get: (a) => web.vault.get(a.key as string),
    secure_vault_delete: (a) => web.vault.delete(a.key as string),
  };
  const invoke = vi.fn(async (command: string, args: Record<string, unknown> = {}) => {
    const run = commands[command];
    if (!run) throw new Error(`unknown command ${command}`);
    try {
      return await run(args);
    } catch (error) {
      if (!isSecureError(error)) throw error;
      // What Tauri hands the webview for a serialized Rust error: a plain object.
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw { code: error.code, message: error.message };
    }
  });
  return {
    invoke: invoke as never as <T>(c: string, a?: Record<string, unknown>) => Promise<T>,
    spy: invoke,
  };
}

contractSuite('tauri bridge transport (web-backed fake commands)', () =>
  createTauriSecure(fakeTauri()),
);

describe('tauri secure bridge', () => {
  it('passes camelCase arguments to the Rust commands', async () => {
    const tauri = fakeTauri();
    const api = createTauriSecure(tauri);
    await api.createSigningKey('k');
    await api.sign('k', 'p', { prompt: 'Sign in' });
    await api.vault.set('v', 'x');
    expect(tauri.spy).toHaveBeenCalledWith('secure_create_key', {
      alias: 'k',
      requireBiometry: false,
    });
    expect(tauri.spy).toHaveBeenCalledWith('secure_sign', {
      alias: 'k',
      payload: 'p',
      prompt: 'Sign in',
    });
    expect(tauri.spy).toHaveBeenCalledWith('secure_vault_set', {
      key: 'v',
      value: 'x',
      requireBiometry: false,
    });
  });

  it('accepts the exact JSON the Rust commands serialize', async () => {
    // Literals asserted on the Rust side by
    // `capabilities_are_honest_and_serialize_camel_case` in secure.rs.
    const replies: Record<string, unknown> = {
      secure_capabilities: JSON.parse(
        '{"platform":"tauri","hardwareBacked":false,"biometry":"none"}',
      ),
      secure_create_key: JSON.parse('{"alias":"k","publicKey":"BPub","hardwareBacked":false}'),
    };
    const api = createTauriSecure({
      invoke: <T>(command: string) => {
        if (command in replies) return Promise.resolve(replies[command] as T);
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
        return Promise.reject(JSON.parse('{"code":"biometry_unavailable","message":"No."}'));
      },
    });
    expect(await api.getCapabilities()).toEqual({
      platform: 'tauri',
      hardwareBacked: false,
      biometry: 'none',
    });
    expect(await api.createSigningKey('k')).toEqual({
      alias: 'k',
      publicKey: 'BPub',
      hardwareBacked: false,
    });
    await expectCode(api.vault.set('v', 'x', { requireBiometry: true }), 'biometry_unavailable');
  });

  it('maps unknown Rust errors to internal', async () => {
    const api = createTauriSecure({ invoke: () => Promise.reject(new Error('command not found')) });
    await expectCode(api.getPublicKey('k'), 'internal');
  });
});
