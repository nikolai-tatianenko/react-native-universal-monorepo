/**
 * Main-process side of the @universal-ds/native-secure contract on Electron.
 *
 * - Signing keys: Node `crypto` ECDSA P-256. The PKCS#8 private key is
 *   encrypted with the OS-backed `safeStorage` (Keychain / DPAPI / libsecret)
 *   and written to `<dir>/keys/<alias>.json` next to its public key.
 * - Vault: each value encrypted with `safeStorage` in `<dir>/vault/<key>.bin`.
 *
 * Honest limits (CONTRACT.md §4): the private key is decrypted into this
 * process to sign, so `hardwareBacked` is always false; there is no biometry,
 * so `requireBiometry` rejects `biometry_unavailable`. Without a real
 * safeStorage backend nothing is written (calls reject `unsupported`), rather
 * than storing secrets in plain text.
 *
 * Pure of Electron imports so it is unit-tested with a fake encryption.
 */
import { createPrivateKey, generateKeyPairSync, sign as nodeSign } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  SecureError,
  isSecureError,
  type Capabilities,
  type SigningKey,
} from '@universal-ds/native-secure/types';
import type { ElectronSecureApi, SecureResult } from '@universal-ds/platform/electron';

/** The subset of Electron's async `safeStorage` API the secure store needs. */
export interface StringEncryption {
  /** False when no OS-backed key is available (then nothing is stored). */
  isEncryptionAvailable(): Promise<boolean>;
  encryptString(plainText: string): Promise<Buffer>;
  decryptString(encrypted: Buffer): Promise<string>;
}

/** Where and how the secure store persists. */
export interface SecureStoreOptions {
  /** Directory owned by the store, e.g. `<userData>/secure`. */
  dir: string;
  encryption: StringEncryption;
}

/** What `keys/<alias>.json` holds. */
interface KeyFile {
  /** Contract public key: base64url X9.62 uncompressed point. */
  publicKey: string;
  /** base64 of `safeStorage.encryptString(pkcs8 PEM)`. */
  privateKey: string;
}

const NAME = /^[A-Za-z0-9._-]{1,128}$/;
/** Generous cap for IPC strings; vault values are meant to stay under 2 KB. */
const MAX_TEXT = 1_000_000;
const FILE_MODE = 0o600;

function invalid(what: string): SecureError {
  return new SecureError('internal', `Invalid ${what} from the renderer.`);
}

function name(value: unknown, what: 'alias' | 'key'): string {
  if (typeof value !== 'string' || !NAME.test(value)) throw invalid(what);
  return value;
}

function text(value: unknown, what: string): string {
  if (typeof value !== 'string' || value.length > MAX_TEXT) throw invalid(what);
  return value;
}

function flag(value: unknown, what: string): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value !== 'boolean') throw invalid(what);
  return value;
}

function errno(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException | null)?.code;
}

/** Resolves the envelope the renderer turns back into a SecureError. */
async function envelope<T>(run: () => Promise<T>): Promise<SecureResult<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    if (isSecureError(error)) return { ok: false, code: error.code, message: error.message };
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, code: 'internal', message };
  }
}

/**
 * One IPC handler per {@link ElectronSecureApi} method, same results, but
 * taking `unknown` arguments because they come from the renderer.
 */
export type SecureHandlers = {
  [K in keyof ElectronSecureApi]: (...args: unknown[]) => ReturnType<ElectronSecureApi[K]>;
};

/**
 * Builds the IPC handlers of the secure API. Arguments are typed `unknown`
 * on purpose: they arrive from the renderer and are validated here.
 *
 * @param options - Storage directory and encryption (Electron's safeStorage in the app).
 */
export function createSecureHandlers({ dir, encryption }: SecureStoreOptions): SecureHandlers {
  const keyPath = (alias: string) => join(dir, 'keys', `${alias}.json`);
  const vaultPath = (key: string) => join(dir, 'vault', `${key}.bin`);

  async function requireEncryption(): Promise<void> {
    if (!(await encryption.isEncryptionAvailable())) {
      throw new SecureError('unsupported', 'OS-backed safeStorage encryption is unavailable.');
    }
  }

  function noBiometry(): SecureError {
    return new SecureError('biometry_unavailable', 'Electron offers no biometry here.');
  }

  async function readKey(alias: string): Promise<KeyFile | null> {
    let raw: string;
    try {
      raw = await readFile(keyPath(alias), 'utf8');
    } catch (error) {
      if (errno(error) === 'ENOENT') return null;
      throw error;
    }
    const parsed = JSON.parse(raw) as Partial<KeyFile>;
    if (typeof parsed.publicKey !== 'string' || typeof parsed.privateKey !== 'string') {
      throw new SecureError('internal', `Key "${alias}" is corrupt.`);
    }
    return { publicKey: parsed.publicKey, privateKey: parsed.privateKey };
  }

  async function remove(path: string): Promise<boolean> {
    try {
      await unlink(path);
      return true;
    } catch (error) {
      if (errno(error) === 'ENOENT') return false;
      throw error;
    }
  }

  const handlers: SecureHandlers = {
    getCapabilities: () =>
      envelope((): Promise<Capabilities> =>
        Promise.resolve({ platform: 'electron', hardwareBacked: false, biometry: 'none' }),
      ),

    createSigningKey: (aliasArg: unknown, requireBiometryArg: unknown) =>
      envelope(async (): Promise<SigningKey> => {
        const alias = name(aliasArg, 'alias');
        if (flag(requireBiometryArg, 'requireBiometry')) throw noBiometry();
        await requireEncryption();
        const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
        // SPKI DER for P-256 is a fixed 26-byte prefix followed by the 65-byte point.
        const point = publicKey.export({ type: 'spki', format: 'der' }).subarray(-65);
        const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
        const file: KeyFile = {
          publicKey: point.toString('base64url'),
          privateKey: (await encryption.encryptString(pem)).toString('base64'),
        };
        await mkdir(join(dir, 'keys'), { recursive: true });
        try {
          // 'wx' fails if the file exists: an alias is never overwritten.
          await writeFile(keyPath(alias), JSON.stringify(file), { flag: 'wx', mode: FILE_MODE });
        } catch (error) {
          if (errno(error) === 'EEXIST') {
            throw new SecureError('key_exists', `Key "${alias}" already exists.`);
          }
          throw error;
        }
        return { alias, publicKey: file.publicKey, hardwareBacked: false };
      }),

    getPublicKey: (aliasArg: unknown) =>
      envelope(async () => (await readKey(name(aliasArg, 'alias')))?.publicKey ?? null),

    sign: (aliasArg: unknown, payloadArg: unknown, promptArg: unknown) =>
      envelope(async () => {
        const alias = name(aliasArg, 'alias');
        const payload = text(payloadArg, 'payload');
        if (promptArg !== null && promptArg !== undefined) text(promptArg, 'prompt');
        const file = await readKey(alias);
        if (!file) throw new SecureError('not_found', `No key "${alias}".`);
        await requireEncryption();
        const pem = await encryption.decryptString(Buffer.from(file.privateKey, 'base64'));
        const signature = nodeSign('sha256', Buffer.from(payload, 'utf8'), {
          key: createPrivateKey(pem),
          dsaEncoding: 'ieee-p1363',
        });
        return signature.toString('base64url');
      }),

    deleteKey: (aliasArg: unknown) => envelope(() => remove(keyPath(name(aliasArg, 'alias')))),

    vaultSet: (keyArg: unknown, valueArg: unknown, requireBiometryArg: unknown) =>
      envelope(async () => {
        const key = name(keyArg, 'key');
        const value = text(valueArg, 'value');
        if (flag(requireBiometryArg, 'requireBiometry')) throw noBiometry();
        await requireEncryption();
        await mkdir(join(dir, 'vault'), { recursive: true });
        await writeFile(vaultPath(key), await encryption.encryptString(value), { mode: FILE_MODE });
        return null;
      }),

    vaultGet: (keyArg: unknown, promptArg: unknown) =>
      envelope(async () => {
        const key = name(keyArg, 'key');
        if (promptArg !== null && promptArg !== undefined) text(promptArg, 'prompt');
        let encrypted: Buffer;
        try {
          encrypted = await readFile(vaultPath(key));
        } catch (error) {
          if (errno(error) === 'ENOENT') return null;
          throw error;
        }
        await requireEncryption();
        return await encryption.decryptString(encrypted);
      }),

    vaultDelete: (keyArg: unknown) => envelope(() => remove(vaultPath(name(keyArg, 'key')))),
  };

  return handlers;
}
