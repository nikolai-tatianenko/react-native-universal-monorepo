import { generateKeyPairSync, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import vectors from '../test/vectors.json';
import { toBase64Url, toRawP256PublicKey } from './encoding';
import { verify, verifySync } from './verify';

describe('shared test vectors', () => {
  it('has the coverage CONTRACT.md promises', () => {
    const valid = vectors.vectors.filter((v) => v.valid);
    const invalid = vectors.vectors.filter((v) => !v.valid);
    expect(valid.length).toBeGreaterThanOrEqual(4);
    expect(invalid.length).toBeGreaterThanOrEqual(4);
    expect(valid.some((v) => v.payload === '')).toBe(true);
    expect(valid.some((v) => Buffer.byteLength(v.payload) > v.payload.length)).toBe(true);
  });

  it.each(vectors.vectors)('$name -> $valid', async (v) => {
    expect(verifySync(v.publicKey, v.payload, v.signature)).toBe(v.valid);
    await expect(verify(v.publicKey, v.payload, v.signature)).resolves.toBe(v.valid);
  });
});

describe('verify', () => {
  it('accepts fresh OpenSSL signatures and rejects them for other payloads', () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const pub = toBase64Url(toRawP256PublicKey(publicKey.export({ format: 'der', type: 'spki' })));
    for (let i = 0; i < 50; i++) {
      const payload = `payload ${i} ✓`;
      const sig = sign('sha256', Buffer.from(payload), {
        key: privateKey,
        dsaEncoding: 'ieee-p1363',
      });
      expect(verifySync(pub, payload, toBase64Url(sig))).toBe(true);
      expect(verifySync(pub, payload + ' ', toBase64Url(sig))).toBe(false);
    }
  });

  it('returns false instead of throwing for garbage', () => {
    const v = vectors.vectors[0]!;
    expect(verifySync('', v.payload, v.signature)).toBe(false);
    expect(verifySync('***', v.payload, v.signature)).toBe(false);
    expect(verifySync(v.publicKey, v.payload, '')).toBe(false);
    expect(verifySync(v.publicKey, v.payload, '!!')).toBe(false);
    // 65 bytes but not on the curve.
    expect(verifySync(toBase64Url(new Uint8Array(65).fill(4)), v.payload, v.signature)).toBe(false);
  });
});
