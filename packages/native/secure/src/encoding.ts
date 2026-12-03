/**
 * Byte encodings shared by every runtime: base64url, UTF-8, and the
 * conversions between what platforms emit (DER signatures, SPKI public keys)
 * and the contract formats (raw r||s, X9.62 uncompressed point).
 *
 * Pure TypeScript with no globals beyond TextEncoder, so it runs unchanged
 * on Hermes, browsers, Node, Electron and Tauri webviews.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const LOOKUP: Record<string, number> = {};
for (let i = 0; i < ALPHABET.length; i++) LOOKUP[ALPHABET.charAt(i)] = i;

/** P-256 scalar / coordinate size in bytes. */
export const P256_SIZE = 32;
/** Length of an X9.62 uncompressed P-256 point. */
export const P256_POINT_LENGTH = 65;
/** Length of a raw IEEE P1363 r||s P-256 signature. */
export const P256_SIGNATURE_LENGTH = 64;

/**
 * DER prefix of a P-256 SubjectPublicKeyInfo (id-ecPublicKey, prime256v1,
 * BIT STRING of 66 bytes). Android `PublicKey.getEncoded()` returns this
 * followed by the 65-byte point.
 */
const P256_SPKI_PREFIX = Uint8Array.from([
  0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a,
  0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
]);

/**
 * Encodes bytes as base64url without padding (RFC 4648 §5).
 *
 * @param bytes - Data to encode.
 */
export function toBase64Url(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = ((bytes[i] ?? 0) << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out +=
      ALPHABET.charAt(n >> 18) +
      ALPHABET.charAt((n >> 12) & 63) +
      ALPHABET.charAt((n >> 6) & 63) +
      ALPHABET.charAt(n & 63);
  }
  const rest = bytes.length - i;
  if (rest === 1) {
    const n = (bytes[i] ?? 0) << 16;
    out += ALPHABET.charAt(n >> 18) + ALPHABET.charAt((n >> 12) & 63);
  } else if (rest === 2) {
    const n = ((bytes[i] ?? 0) << 16) | ((bytes[i + 1] ?? 0) << 8);
    out +=
      ALPHABET.charAt(n >> 18) + ALPHABET.charAt((n >> 12) & 63) + ALPHABET.charAt((n >> 6) & 63);
  }
  return out;
}

/**
 * Strictly decodes base64url without padding, as the contract requires.
 * Rejects padding, the standard `+`/`/` alphabet, whitespace, impossible
 * lengths and non-canonical trailing bits.
 *
 * @param text - base64url string.
 * @throws TypeError when `text` is not canonical unpadded base64url.
 */
export function fromBase64Url(text: string): Uint8Array {
  if (text.length % 4 === 1) throw new TypeError('Invalid base64url length.');
  const out = new Uint8Array(Math.floor((text.length * 3) / 4));
  let bits = 0;
  let value = 0;
  let o = 0;
  for (let i = 0; i < text.length; i++) {
    const v = LOOKUP[text.charAt(i)];
    if (v === undefined) throw new TypeError('Invalid base64url character.');
    value = (value << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (value >> bits) & 0xff;
    }
  }
  if ((value & ((1 << bits) - 1)) !== 0) throw new TypeError('Non-canonical base64url.');
  return out;
}

/**
 * Leniently decodes base64 or base64url, with or without padding. Only for
 * values coming from native code (Swift `base64EncodedString`, Android
 * `Base64.NO_WRAP`); contract inputs use {@link fromBase64Url}.
 *
 * @param text - base64 or base64url string.
 */
export function fromBase64Any(text: string): Uint8Array {
  return fromBase64Url(text.replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'));
}

/**
 * UTF-8 bytes of `text` (lone surrogates become U+FFFD, as TextEncoder does).
 *
 * @param text - String to encode.
 */
export function utf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/**
 * Converts a DER `ECDSA-Sig-Value` (SEQUENCE of two INTEGERs), as produced
 * by Apple Security.framework and Android Keystore, to raw IEEE P1363 r||s.
 *
 * @param der - DER-encoded signature.
 * @param size - Scalar size in bytes (32 for P-256).
 * @throws TypeError when `der` is not a strict DER signature for that size.
 */
export function derToP1363(der: Uint8Array, size: number = P256_SIZE): Uint8Array {
  let pos = 0;
  const fail = (why: string): never => {
    throw new TypeError(`Invalid DER signature: ${why}.`);
  };
  const readLength = (): number => {
    const first = der[pos++];
    if (first === undefined) return fail('truncated');
    if (first < 0x80) return first;
    if (first !== 0x81) return fail('unsupported length form');
    const len = der[pos++];
    if (len === undefined || len < 0x80) return fail('non-minimal length');
    return len;
  };
  const readInteger = (): Uint8Array => {
    if (der[pos++] !== 0x02) fail('expected INTEGER');
    const len = readLength();
    if (len === 0 || pos + len > der.length) fail('bad INTEGER length');
    let bytes = der.subarray(pos, pos + len);
    pos += len;
    if ((bytes[0] ?? 0) & 0x80) fail('negative INTEGER');
    if (bytes.length > 1 && bytes[0] === 0 && !((bytes[1] ?? 0) & 0x80))
      fail('non-minimal INTEGER');
    if (bytes[0] === 0 && bytes.length > 1) bytes = bytes.subarray(1);
    if (bytes.length > size) fail('INTEGER too large');
    return bytes;
  };

  if (der[pos++] !== 0x30) fail('expected SEQUENCE');
  const seqLen = readLength();
  if (pos + seqLen !== der.length) fail('SEQUENCE length mismatch');
  const r = readInteger();
  const s = readInteger();
  if (pos !== der.length) fail('trailing bytes');

  const out = new Uint8Array(size * 2);
  out.set(r, size - r.length);
  out.set(s, size * 2 - s.length);
  return out;
}

/** Minimal DER INTEGER body for an unsigned big-endian value. */
function derIntegerBody(bytes: Uint8Array): Uint8Array {
  let start = 0;
  while (start < bytes.length - 1 && bytes[start] === 0) start++;
  const trimmed = bytes.subarray(start);
  if (!((trimmed[0] ?? 0) & 0x80)) return trimmed;
  const padded = new Uint8Array(trimmed.length + 1);
  padded.set(trimmed, 1);
  return padded;
}

/**
 * Converts a raw IEEE P1363 r||s signature to DER `ECDSA-Sig-Value`, for
 * platforms whose verify APIs only take DER.
 *
 * @param raw - r||s, each half `raw.length / 2` bytes.
 * @throws TypeError when `raw` is empty or of odd length.
 */
export function p1363ToDer(raw: Uint8Array): Uint8Array {
  if (raw.length === 0 || raw.length % 2 !== 0) {
    throw new TypeError('Invalid P1363 signature length.');
  }
  const half = raw.length / 2;
  const r = derIntegerBody(raw.subarray(0, half));
  const s = derIntegerBody(raw.subarray(half));
  const bodyLen = 2 + r.length + 2 + s.length;
  const header = bodyLen < 0x80 ? [0x30, bodyLen] : [0x30, 0x81, bodyLen];
  const out = new Uint8Array(header.length + bodyLen);
  out.set(header, 0);
  let pos = header.length;
  out[pos++] = 0x02;
  out[pos++] = r.length;
  out.set(r, pos);
  pos += r.length;
  out[pos++] = 0x02;
  out[pos++] = s.length;
  out.set(s, pos);
  return out;
}

/**
 * Normalizes a P-256 public key to the contract's 65-byte X9.62 point.
 * Accepts the point itself (Apple `SecKeyCopyExternalRepresentation`) or a
 * 91-byte SubjectPublicKeyInfo (Android `getEncoded()`, WebCrypto 'spki').
 *
 * @param bytes - Point or SPKI.
 * @throws TypeError for anything else.
 */
export function toRawP256PublicKey(bytes: Uint8Array): Uint8Array {
  if (bytes.length === P256_POINT_LENGTH && bytes[0] === 0x04) return bytes;
  if (
    bytes.length === P256_SPKI_PREFIX.length + P256_POINT_LENGTH &&
    P256_SPKI_PREFIX.every((b, i) => bytes[i] === b) &&
    bytes[P256_SPKI_PREFIX.length] === 0x04
  ) {
    return bytes.subarray(P256_SPKI_PREFIX.length);
  }
  throw new TypeError('Not a P-256 uncompressed point or SubjectPublicKeyInfo.');
}

/**
 * Wraps a 65-byte X9.62 point in a P-256 SubjectPublicKeyInfo, for APIs
 * that import 'spki' (Node, Java `X509EncodedKeySpec`).
 *
 * @param point - Uncompressed point.
 */
export function p256PointToSpki(point: Uint8Array): Uint8Array {
  if (point.length !== P256_POINT_LENGTH || point[0] !== 0x04) {
    throw new TypeError('Not a P-256 uncompressed point.');
  }
  const out = new Uint8Array(P256_SPKI_PREFIX.length + P256_POINT_LENGTH);
  out.set(P256_SPKI_PREFIX, 0);
  out.set(point, P256_SPKI_PREFIX.length);
  return out;
}
