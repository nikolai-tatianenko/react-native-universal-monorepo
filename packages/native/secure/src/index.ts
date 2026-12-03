import { requireOptionalNativeModule } from 'expo-modules-core';
import { fromBase64Any, derToP1363, toBase64Url, toRawP256PublicKey } from './encoding';
import {
  SECURE_ERROR_CODES,
  SecureError,
  assertName,
  isSecureError,
  type Biometry,
  type Capabilities,
  type SecureApi,
  type SecureErrorCode,
  type SigningKey,
} from './types';
import { verify } from './verify';

/**
 * Native wire protocol of the `UdsSecure` Expo Module (Swift + Kotlin).
 * Natives return what their platform APIs emit; this facade converts to the
 * contract formats in one tested place (CONTRACT.md §Native wire protocol).
 *
 * - public keys: standard base64 of the X9.62 point (iOS) or SPKI DER (Android)
 * - signatures: standard base64 of the DER ECDSA-Sig-Value
 * - optional arguments: null when absent
 * - errors: rejected with `code` set to a contract code, optionally written
 *   as `ERR_<CODE>` or `ERR_SECURE_<CODE>` (Expo's CodedException style)
 */
export interface UdsSecureNativeModule {
  getCapabilities(): Promise<{ platform: string; hardwareBacked: boolean; biometry: string }>;
  createSigningKey(
    alias: string,
    requireBiometry: boolean,
  ): Promise<{ publicKey: string; hardwareBacked: boolean }>;
  getPublicKey(alias: string): Promise<string | null>;
  sign(alias: string, payload: string, prompt: string | null): Promise<string>;
  deleteKey(alias: string): Promise<boolean>;
  vaultSet(key: string, value: string, requireBiometry: boolean): Promise<void>;
  vaultGet(key: string, prompt: string | null): Promise<string | null>;
  vaultDelete(key: string): Promise<boolean>;
}

const BIOMETRY: readonly Biometry[] = [
  'faceId',
  'touchId',
  'opticId',
  'fingerprint',
  'face',
  'none',
];

/**
 * Maps anything a native module rejects with onto a {@link SecureError}.
 * Unknown codes become 'internal'; the original error is kept as `cause`.
 *
 * @param error - Rejection value from the native module.
 */
export function toSecureError(error: unknown): SecureError {
  if (isSecureError(error)) return error;
  const raw = (error as { code?: unknown } | null)?.code;
  const message = error instanceof Error ? error.message : String(error);
  if (typeof raw === 'string') {
    const code = raw
      .toLowerCase()
      .replace(/^err_/, '')
      .replace(/^secure_/, '');
    if (SECURE_ERROR_CODES.includes(code as SecureErrorCode)) {
      return new SecureError(code as SecureErrorCode, message, { cause: error });
    }
  }
  return new SecureError('internal', message, { cause: error });
}

/**
 * Builds the facade over a native module (or null when it is not linked).
 * Exported for tests and for runtimes that obtain the module differently.
 *
 * @param native - The linked `UdsSecure` module, or null.
 */
export function createNativeSecure(native: UdsSecureNativeModule | null): SecureApi {
  /** Validates `name` (rejecting, not throwing), then runs and maps native errors. */
  async function call<T>(
    name: readonly ['alias' | 'key', string] | null,
    run: (m: UdsSecureNativeModule) => Promise<T>,
  ): Promise<T> {
    if (name) assertName(name[0], name[1]);
    if (!native) throw new SecureError('unsupported', 'UdsSecure native module is not linked.');
    try {
      return await run(native);
    } catch (error) {
      throw toSecureError(error);
    }
  }

  function publicKeyOut(wire: string): string {
    try {
      return toBase64Url(toRawP256PublicKey(fromBase64Any(wire)));
    } catch (error) {
      throw new SecureError('internal', 'Native returned a malformed public key.', {
        cause: error,
      });
    }
  }

  return {
    getCapabilities: () =>
      call(null, async (m): Promise<Capabilities> => {
        const caps = await m.getCapabilities();
        const biometry = BIOMETRY.includes(caps.biometry as Biometry)
          ? (caps.biometry as Biometry)
          : 'none';
        return { platform: caps.platform, hardwareBacked: caps.hardwareBacked, biometry };
      }),

    createSigningKey: (alias, opts) =>
      call(['alias', alias], async (m): Promise<SigningKey> => {
        const key = await m.createSigningKey(alias, opts?.requireBiometry ?? false);
        return {
          alias,
          publicKey: publicKeyOut(key.publicKey),
          hardwareBacked: key.hardwareBacked,
        };
      }),

    getPublicKey: (alias) =>
      call(['alias', alias], async (m) => {
        const wire = await m.getPublicKey(alias);
        return wire === null ? null : publicKeyOut(wire);
      }),

    sign: (alias, payload, opts) =>
      call(['alias', alias], async (m) => {
        const der = await m.sign(alias, payload, opts?.prompt ?? null);
        try {
          return toBase64Url(derToP1363(fromBase64Any(der)));
        } catch (error) {
          throw new SecureError('internal', 'Native returned a malformed signature.', {
            cause: error,
          });
        }
      }),

    deleteKey: (alias) => call(['alias', alias], (m) => m.deleteKey(alias)),

    vault: {
      set: (key, value, opts) =>
        call(['key', key], (m) => m.vaultSet(key, value, opts?.requireBiometry ?? false)),
      get: (key, opts) => call(['key', key], (m) => m.vaultGet(key, opts?.prompt ?? null)),
      delete: (key) => call(['key', key], (m) => m.vaultDelete(key)),
    },

    verify,
  };
}

const UdsSecure = requireOptionalNativeModule<UdsSecureNativeModule>('UdsSecure');

/** True when the Swift/Kotlin module is linked into this build. */
export const isAvailable = UdsSecure !== null;

/**
 * The secure API backed by Secure Enclave / Android Keystore. Every method
 * except `verify` rejects with `unsupported` when the module is not linked.
 */
export const secure: SecureApi = createNativeSecure(UdsSecure);

export * from './types';
export * from './encoding';
export { verify, verifySync } from './verify';
