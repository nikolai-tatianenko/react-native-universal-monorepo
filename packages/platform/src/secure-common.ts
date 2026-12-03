/**
 * Shared plumbing of the web, Electron and Tauri secure bridges: name
 * validation before any I/O and one error mapping onto the contract codes.
 */
import {
  SECURE_ERROR_CODES,
  SecureError,
  assertName,
  isSecureError,
  type SecureErrorCode,
} from '@universal-ds/native-secure/portable';

/** A name to validate before the call: key alias or vault key. */
export type SecureName = readonly ['alias' | 'key', string];

/**
 * Maps any rejection onto a {@link SecureError}. Objects carrying a contract
 * `code` (Tauri command errors, IPC envelopes) keep it; anything else becomes
 * `internal`, with the original kept as `cause`.
 *
 * @param error - Whatever the runtime rejected with.
 */
export function toSecureError(error: unknown): SecureError {
  if (isSecureError(error)) return error;
  const fields = (typeof error === 'object' && error !== null ? error : {}) as {
    code?: unknown;
    message?: unknown;
  };
  const message =
    typeof fields.message === 'string'
      ? fields.message
      : typeof error === 'string'
        ? error
        : 'Secure operation failed.';
  const code = SECURE_ERROR_CODES.includes(fields.code as SecureErrorCode)
    ? (fields.code as SecureErrorCode)
    : 'internal';
  return new SecureError(code, message, { cause: error });
}

/**
 * Runs one secure operation: validates `name` first (a bad name rejects with a
 * TypeError, as CONTRACT.md §2 requires), then maps every failure through
 * {@link toSecureError}.
 *
 * @param name - Name to validate, or null for calls that take none.
 * @param run - The operation.
 */
export async function secureCall<T>(name: SecureName | null, run: () => Promise<T>): Promise<T> {
  if (name) assertName(name[0], name[1]);
  try {
    return await run();
  } catch (error) {
    throw toSecureError(error);
  }
}
