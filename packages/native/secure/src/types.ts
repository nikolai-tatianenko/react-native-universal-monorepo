/**
 * Public types of @universal-ds/native-secure. Every runtime (iOS, Android,
 * web, Electron, Tauri) implements {@link SecureApi} exactly; CONTRACT.md is
 * the normative description.
 */

/** Biometric sensor the device offers for user presence checks. */
export type Biometry = 'faceId' | 'touchId' | 'opticId' | 'fingerprint' | 'face' | 'none';

/** What the current runtime can honestly provide. */
export interface Capabilities {
  /** Runtime id, e.g. 'ios', 'android', 'web', 'electron', 'tauri'. */
  platform: string;
  /** True only when new keys are generated inside Secure Enclave / StrongBox / TEE. */
  hardwareBacked: boolean;
  /** Enrolled biometry usable for `requireBiometry`, or 'none'. */
  biometry: Biometry;
}

/** Options for {@link SecureApi.createSigningKey}. */
export interface CreateKeyOptions {
  /** Every `sign` with this key needs a successful biometric check. Default false. */
  requireBiometry?: boolean;
}

/** A freshly created signing key. The private half never leaves the runtime. */
export interface SigningKey {
  alias: string;
  /** X9.62 uncompressed P-256 point (65 bytes, 0x04||X||Y), base64url without padding. */
  publicKey: string;
  /** True only when this key provably lives in secure hardware. */
  hardwareBacked: boolean;
}

/** Options for {@link SecureApi.sign} and {@link SecureVault.get}. */
export interface PromptOptions {
  /** Reason shown in the biometric prompt (only used when the item requires biometry). */
  prompt?: string;
}

/** Options for {@link SecureVault.set}. */
export interface VaultSetOptions {
  /** Reading the value back needs a successful biometric check. Default false. */
  requireBiometry?: boolean;
}

/** Small-secret storage (tokens, passwords), encrypted at rest by the platform. */
export interface SecureVault {
  /** Stores `value` under `key`, replacing any previous value. */
  set(key: string, value: string, opts?: VaultSetOptions): Promise<void>;
  /** The stored value, or null when `key` is not stored. */
  get(key: string, opts?: PromptOptions): Promise<string | null>;
  /** Removes `key`. Resolves false when it was not stored. */
  delete(key: string): Promise<boolean>;
}

/** The one API every runtime implements. See CONTRACT.md. */
export interface SecureApi {
  getCapabilities(): Promise<Capabilities>;
  /** Generates a new P-256 key. Rejects with `key_exists` if `alias` is taken. */
  createSigningKey(alias: string, opts?: CreateKeyOptions): Promise<SigningKey>;
  /** Public key of `alias` (base64url X9.62), or null when there is no such key. */
  getPublicKey(alias: string): Promise<string | null>;
  /**
   * ECDSA P-256 / SHA-256 over the UTF-8 bytes of `payload`.
   * Resolves the raw r||s signature (64 bytes) as base64url without padding.
   */
  sign(alias: string, payload: string, opts?: PromptOptions): Promise<string>;
  /** Deletes `alias`. Resolves false when there was no such key. */
  deleteKey(alias: string): Promise<boolean>;
  vault: SecureVault;
  /** Pure verification; never throws, resolves false for any malformed input. */
  verify(publicKey: string, payload: string, signature: string): Promise<boolean>;
}

/** Every failure a {@link SecureApi} call can reject with. */
export type SecureErrorCode =
  | 'not_found'
  | 'user_canceled'
  | 'biometry_unavailable'
  | 'biometry_lockout'
  | 'auth_failed'
  | 'key_exists'
  | 'unsupported'
  | 'internal';

/** All codes, in declaration order. */
export const SECURE_ERROR_CODES: readonly SecureErrorCode[] = [
  'not_found',
  'user_canceled',
  'biometry_unavailable',
  'biometry_lockout',
  'auth_failed',
  'key_exists',
  'unsupported',
  'internal',
];

/** The only error type a {@link SecureApi} rejects with. */
export class SecureError extends Error {
  /** Stable, platform-independent failure code. */
  readonly code: SecureErrorCode;

  /**
   * @param code - Contract error code.
   * @param message - Human-readable detail (not stable; do not match on it).
   * @param options - Standard `cause` to keep the platform error for debugging.
   */
  constructor(code: SecureErrorCode, message?: string, options?: { cause?: unknown }) {
    super(message ?? code, options);
    this.name = 'SecureError';
    this.code = code;
  }
}

/** Type guard for {@link SecureError} that also works across bundle copies. */
export function isSecureError(error: unknown): error is SecureError {
  return (
    error instanceof SecureError ||
    (error instanceof Error &&
      error.name === 'SecureError' &&
      SECURE_ERROR_CODES.includes((error as { code?: unknown }).code as SecureErrorCode))
  );
}

const NAME_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

/**
 * Validates a key alias or vault key: 1-128 chars of `[A-Za-z0-9._-]`.
 * A bad name is a programmer error, so it throws a TypeError (not a SecureError).
 *
 * @param kind - 'alias' or 'key', used in the message.
 * @param name - The value to check.
 */
export function assertName(kind: 'alias' | 'key', name: string): void {
  if (!NAME_PATTERN.test(name)) {
    throw new TypeError(`Invalid ${kind} "${name}": use 1-128 characters of [A-Za-z0-9._-].`);
  }
}
