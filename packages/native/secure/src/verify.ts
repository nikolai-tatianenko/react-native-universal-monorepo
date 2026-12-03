import { p256 } from '@noble/curves/nist.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { P256_POINT_LENGTH, P256_SIGNATURE_LENGTH, fromBase64Url, utf8 } from './encoding';

/**
 * Verifies a contract signature synchronously. Pure JavaScript
 * (@noble/curves), so it behaves identically on Hermes, which has no
 * WebCrypto, and on every web/desktop runtime. See CONTRACT.md §Verify.
 *
 * Accepts both low-S and high-S signatures: Secure Enclave, Android Keystore,
 * WebCrypto and Node do not normalize S, so rejecting high-S would reject
 * roughly half of all genuine signatures.
 *
 * @param publicKey - base64url X9.62 uncompressed P-256 point (65 bytes).
 * @param payload - The signed string; its UTF-8 bytes are hashed with SHA-256.
 * @param signature - base64url raw r||s (64 bytes).
 * @returns false for an invalid signature or any malformed input; never throws.
 */
export function verifySync(publicKey: string, payload: string, signature: string): boolean {
  try {
    const point = fromBase64Url(publicKey);
    const sig = fromBase64Url(signature);
    if (point.length !== P256_POINT_LENGTH || point[0] !== 0x04) return false;
    if (sig.length !== P256_SIGNATURE_LENGTH) return false;
    return p256.verify(sig, sha256(utf8(payload)), point, { lowS: false, prehash: false });
  } catch {
    return false;
  }
}

/**
 * Async form of {@link verifySync}, matching `SecureApi.verify`.
 *
 * @param publicKey - base64url X9.62 uncompressed P-256 point.
 * @param payload - The signed string.
 * @param signature - base64url raw r||s.
 */
export function verify(publicKey: string, payload: string, signature: string): Promise<boolean> {
  return Promise.resolve(verifySync(publicKey, payload, signature));
}
