import NativeNtCrypto from './NativeNtCrypto';

/** True when the TurboModule is linked into the running binary. */
export const isAvailable = NativeNtCrypto !== null;

/** SHA-256 via the native C++ core, or null when the module is not linked. */
export function sha256(input: string): string | null {
  return NativeNtCrypto ? NativeNtCrypto.sha256(input) : null;
}

export function implementation(): string | null {
  return NativeNtCrypto ? NativeNtCrypto.implementation() : null;
}
