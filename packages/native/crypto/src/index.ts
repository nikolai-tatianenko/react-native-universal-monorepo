import NativeUdsCrypto from './NativeUdsCrypto';

/** True when the TurboModule is linked into the running binary. */
export const isAvailable = NativeUdsCrypto !== null;

/** SHA-256 via the native C++ core, or null when the module is not linked. */
export function sha256(input: string): string | null {
  return NativeUdsCrypto ? NativeUdsCrypto.sha256(input) : null;
}

export function implementation(): string | null {
  return NativeUdsCrypto ? NativeUdsCrypto.implementation() : null;
}
