import { generateKeyPairSync, sign } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import {
  SecureError,
  createNativeSecure,
  isAvailable,
  isSecureError,
  secure,
  toSecureError,
  type UdsSecureNativeModule as Native,
} from './index';

// Not linked: no Expo runtime in Node.
vi.mock('expo-modules-core', () => ({ requireOptionalNativeModule: () => null }));

/** A fake native module that behaves like Android: SPKI public keys, DER signatures. */
function fakeNative(overrides: Partial<Native> = {}): Native {
  const ec = new Map<string, ReturnType<typeof generateKeyPairSync>>();
  const vault = new Map<string, string>();
  const notFound = () => Object.assign(new Error('missing'), { code: 'ERR_SECURE_NOT_FOUND' });
  return {
    getCapabilities: () =>
      Promise.resolve({ platform: 'android', hardwareBacked: true, biometry: 'fingerprint' }),
    createSigningKey: (alias) => {
      if (ec.has(alias))
        return Promise.reject(Object.assign(new Error('dup'), { code: 'key_exists' }));
      const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
      ec.set(alias, pair);
      const spki = pair.publicKey.export({ format: 'der', type: 'spki' });
      return Promise.resolve({ publicKey: spki.toString('base64'), hardwareBacked: true });
    },
    getPublicKey: (alias) => {
      const pair = ec.get(alias);
      return Promise.resolve(
        pair ? pair.publicKey.export({ format: 'der', type: 'spki' }).toString('base64') : null,
      );
    },
    sign: (alias, payload) => {
      const pair = ec.get(alias);
      if (!pair) return Promise.reject(notFound());
      const der = sign('sha256', Buffer.from(payload, 'utf8'), {
        key: pair.privateKey,
        dsaEncoding: 'der',
      });
      return Promise.resolve(der.toString('base64'));
    },
    deleteKey: (alias) => Promise.resolve(ec.delete(alias)),
    vaultSet: (key, value) => {
      vault.set(key, value);
      return Promise.resolve();
    },
    vaultGet: (key) => Promise.resolve(vault.get(key) ?? null),
    vaultDelete: (key) => Promise.resolve(vault.delete(key)),
    ...overrides,
  };
}

describe('toSecureError', () => {
  it.each([
    ['not_found', 'not_found'],
    ['ERR_NOT_FOUND', 'not_found'],
    ['ERR_SECURE_USER_CANCELED', 'user_canceled'],
    ['biometry_lockout', 'biometry_lockout'],
    ['ERR_BIOMETRY_UNAVAILABLE', 'biometry_unavailable'],
    ['ERR_SECURE_AUTH_FAILED', 'auth_failed'],
    ['KEY_EXISTS', 'key_exists'],
    ['ERR_UNSUPPORTED', 'unsupported'],
    ['ERR_SOMETHING_ELSE', 'internal'],
  ])('maps code %s to %s', (raw, expected) => {
    const original = Object.assign(new Error('boom'), { code: raw });
    const mapped = toSecureError(original);
    expect(mapped).toBeInstanceOf(SecureError);
    expect(mapped.code).toBe(expected);
    expect(mapped.message).toBe('boom');
    expect(mapped.cause).toBe(original);
  });

  it('maps errors without a code, and non-errors, to internal', () => {
    expect(toSecureError(new Error('x')).code).toBe('internal');
    expect(toSecureError('just a string').code).toBe('internal');
    expect(toSecureError(null).code).toBe('internal');
  });

  it('passes SecureErrors through unchanged', () => {
    const e = new SecureError('user_canceled');
    expect(toSecureError(e)).toBe(e);
    expect(isSecureError(e)).toBe(true);
    expect(isSecureError(new Error('x'))).toBe(false);
  });
});

describe('module not linked', () => {
  it('reports unavailable and rejects every native call with unsupported', async () => {
    expect(isAvailable).toBe(false);
    const calls = [
      secure.getCapabilities(),
      secure.createSigningKey('k'),
      secure.getPublicKey('k'),
      secure.sign('k', 'p'),
      secure.deleteKey('k'),
      secure.vault.set('k', 'v'),
      secure.vault.get('k'),
      secure.vault.delete('k'),
    ];
    for (const call of calls) {
      await expect(call).rejects.toMatchObject({ name: 'SecureError', code: 'unsupported' });
    }
  });

  it('still verifies, because verify is pure', async () => {
    await expect(secure.verify('AA', 'p', 'AA')).resolves.toBe(false);
  });
});

describe('createNativeSecure', () => {
  it('converts native SPKI + DER into contract formats that verify', async () => {
    const api = createNativeSecure(fakeNative());
    const key = await api.createSigningKey('device-key');
    expect(key.alias).toBe('device-key');
    expect(key.hardwareBacked).toBe(true);
    expect(key.publicKey).toMatch(/^[A-Za-z0-9_-]{87}$/);
    expect(await api.getPublicKey('device-key')).toBe(key.publicKey);

    for (const payload of ['', 'hello', 'Привет 👋']) {
      const signature = await api.sign('device-key', payload);
      expect(signature).toMatch(/^[A-Za-z0-9_-]{86}$/);
      await expect(api.verify(key.publicKey, payload, signature)).resolves.toBe(true);
      await expect(api.verify(key.publicKey, payload + '.', signature)).resolves.toBe(false);
    }
  });

  it('maps native rejections onto SecureError codes', async () => {
    const api = createNativeSecure(fakeNative());
    await api.createSigningKey('a');
    await expect(api.createSigningKey('a')).rejects.toMatchObject({ code: 'key_exists' });
    await expect(api.sign('missing', 'x')).rejects.toMatchObject({ code: 'not_found' });
    expect(await api.getPublicKey('missing')).toBeNull();
    expect(await api.deleteKey('a')).toBe(true);
    expect(await api.deleteKey('a')).toBe(false);
  });

  it('passes prompt/requireBiometry as null/false defaults to native', async () => {
    const native = fakeNative();
    const createSpy = vi.spyOn(native, 'createSigningKey');
    const signSpy = vi.spyOn(native, 'sign');
    const setSpy = vi.spyOn(native, 'vaultSet');
    const getSpy = vi.spyOn(native, 'vaultGet');
    const api = createNativeSecure(native);
    await api.createSigningKey('k');
    await api.createSigningKey('k2', { requireBiometry: true });
    await api.sign('k', 'x');
    await api.sign('k', 'x', { prompt: 'Approve' });
    await api.vault.set('t', 'v');
    await api.vault.set('t', 'v', { requireBiometry: true });
    await api.vault.get('t');
    await api.vault.get('t', { prompt: 'Unlock' });
    expect(createSpy.mock.calls).toEqual([
      ['k', false],
      ['k2', true],
    ]);
    expect(signSpy.mock.calls).toEqual([
      ['k', 'x', null],
      ['k', 'x', 'Approve'],
    ]);
    expect(setSpy.mock.calls).toEqual([
      ['t', 'v', false],
      ['t', 'v', true],
    ]);
    expect(getSpy.mock.calls).toEqual([
      ['t', null],
      ['t', 'Unlock'],
    ]);
  });

  it('round-trips the vault', async () => {
    const api = createNativeSecure(fakeNative());
    expect(await api.vault.get('token')).toBeNull();
    await api.vault.set('token', 'sécret ✓');
    expect(await api.vault.get('token')).toBe('sécret ✓');
    expect(await api.vault.delete('token')).toBe(true);
    expect(await api.vault.delete('token')).toBe(false);
  });

  it('accepts the iOS raw-point public key format too', async () => {
    const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const point = pair.publicKey.export({ format: 'der', type: 'spki' }).subarray(-65);
    const api = createNativeSecure(
      fakeNative({ getPublicKey: () => Promise.resolve(point.toString('base64')) }),
    );
    expect(await api.getPublicKey('k')).toBe(point.toString('base64url'));
  });

  it('rejects malformed native output as internal', async () => {
    const api = createNativeSecure(
      fakeNative({
        getPublicKey: () => Promise.resolve('AAAA'),
        sign: () => Promise.resolve('AAAA'),
      }),
    );
    await expect(api.getPublicKey('k')).rejects.toMatchObject({ code: 'internal' });
    await expect(api.sign('k', 'x')).rejects.toMatchObject({ code: 'internal' });
  });

  it('normalizes unknown biometry to none', async () => {
    const api = createNativeSecure(
      fakeNative({
        getCapabilities: () =>
          Promise.resolve({ platform: 'ios', hardwareBacked: false, biometry: 'iris' }),
      }),
    );
    expect(await api.getCapabilities()).toEqual({
      platform: 'ios',
      hardwareBacked: false,
      biometry: 'none',
    });
  });

  it('rejects (not throws) invalid aliases and keys with a TypeError', async () => {
    const api = createNativeSecure(fakeNative());
    const pending = api.sign('bad alias!', 'x');
    await expect(pending).rejects.toBeInstanceOf(TypeError);
    await expect(api.vault.set('', 'v')).rejects.toBeInstanceOf(TypeError);
    await expect(api.createSigningKey('x'.repeat(129))).rejects.toBeInstanceOf(TypeError);
  });
});
