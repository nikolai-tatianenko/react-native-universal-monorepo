import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  derToP1363,
  fromBase64Any,
  fromBase64Url,
  p1363ToDer,
  p256PointToSpki,
  toBase64Url,
  toRawP256PublicKey,
  utf8,
} from './encoding';

const hex = (h: string) => Uint8Array.from(Buffer.from(h.replace(/\s/g, ''), 'hex'));

describe('base64url', () => {
  it('matches Node for every length 0..64 and round-trips', () => {
    for (let len = 0; len <= 64; len++) {
      const bytes = randomBytes(len);
      const encoded = toBase64Url(bytes);
      expect(encoded).toBe(bytes.toString('base64url'));
      expect(Buffer.from(fromBase64Url(encoded))).toEqual(bytes);
    }
  });

  it('round-trips every byte value', () => {
    const all = Uint8Array.from({ length: 256 }, (_, i) => i);
    expect(fromBase64Url(toBase64Url(all))).toEqual(all);
  });

  it('rejects padding, standard alphabet, whitespace and impossible lengths', () => {
    expect(() => fromBase64Url('AA==')).toThrow(TypeError);
    expect(() => fromBase64Url('a+b/')).toThrow(TypeError);
    expect(() => fromBase64Url('AA AA')).toThrow(TypeError);
    expect(() => fromBase64Url('A')).toThrow(TypeError);
    expect(() => fromBase64Url('AAAAA')).toThrow(TypeError);
  });

  it('rejects non-canonical trailing bits', () => {
    expect(fromBase64Url('AA')).toEqual(Uint8Array.of(0));
    expect(() => fromBase64Url('AB')).toThrow(TypeError);
  });

  it('decodes native base64 leniently (padding, +/)', () => {
    const bytes = Uint8Array.of(0xfb, 0xff, 0xbf);
    expect(fromBase64Any('+/+/')).toEqual(bytes);
    expect(fromBase64Any('-_-_')).toEqual(bytes);
    expect(fromBase64Any('AA==')).toEqual(Uint8Array.of(0));
  });
});

describe('utf8', () => {
  it('encodes multi-byte characters', () => {
    expect(Buffer.from(utf8('é👋'))).toEqual(Buffer.from('é👋', 'utf8'));
    expect(utf8('')).toHaveLength(0);
  });
});

describe('DER <-> P1363', () => {
  const zeros = '00'.repeat(31);

  it('handles high-bit-set r and s (DER adds a 0x00 sign byte)', () => {
    const raw = hex('80' + '11'.repeat(31) + 'ff' + '22'.repeat(31));
    const der = p1363ToDer(raw);
    expect(Buffer.from(der).toString('hex')).toBe(
      '3046' + '022100' + '80' + '11'.repeat(31) + '022100' + 'ff' + '22'.repeat(31),
    );
    expect(derToP1363(der)).toEqual(raw);
  });

  it('handles leading zero bytes (DER strips them, P1363 pads them back)', () => {
    const raw = hex('0000' + '7f'.repeat(30) + zeros + '01');
    const der = p1363ToDer(raw);
    expect(Buffer.from(der).toString('hex')).toBe('3023' + '021e' + '7f'.repeat(30) + '020101');
    expect(derToP1363(der)).toEqual(raw);
  });

  it('handles a leading zero followed by a high-bit byte', () => {
    const raw = hex('00' + '90'.repeat(31) + '01'.repeat(32));
    const der = p1363ToDer(raw);
    expect(Buffer.from(der).toString('hex')).toBe(
      '3044' + '022000' + '90'.repeat(31) + '0220' + '01'.repeat(32),
    );
    expect(derToP1363(der)).toEqual(raw);
  });

  it('encodes zero as a single 0x00 byte', () => {
    expect(Buffer.from(p1363ToDer(new Uint8Array(64))).toString('hex')).toBe('3006020100020100');
  });

  it('agrees with OpenSSL DER for many real signatures', () => {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    for (let i = 0; i < 200; i++) {
      const data = Buffer.from(`msg ${i}`);
      const der = sign('sha256', data, { key: privateKey, dsaEncoding: 'der' });
      const raw = derToP1363(der);
      expect(raw).toHaveLength(64);
      expect(Buffer.from(p1363ToDer(raw))).toEqual(der);
    }
  });

  it('rejects malformed DER', () => {
    const good = p1363ToDer(hex('01'.repeat(64)));
    const bad = [
      new Uint8Array(0),
      hex('3100'),
      good.subarray(0, good.length - 1),
      Uint8Array.from([...good, 0]),
      hex('3006020180020101'), // negative r
      hex('300702020001020101'), // non-minimal r
      hex('3006020000020101'.slice(0, 12)),
      hex('3025022101' + '01'.repeat(32) + '020101'), // r 33 bytes, too large
      hex('30810602010102010101'.slice(0, 16)), // non-minimal long length
    ];
    for (const der of bad) expect(() => derToP1363(der)).toThrow(TypeError);
  });

  it('rejects odd or empty P1363 input', () => {
    expect(() => p1363ToDer(new Uint8Array(0))).toThrow(TypeError);
    expect(() => p1363ToDer(new Uint8Array(63))).toThrow(TypeError);
  });
});

describe('public key formats', () => {
  it('converts SPKI (Android getEncoded) to the X9.62 point and back', () => {
    const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const spki = Uint8Array.from(publicKey.export({ format: 'der', type: 'spki' }));
    const point = toRawP256PublicKey(spki);
    expect(point).toHaveLength(65);
    expect(point[0]).toBe(0x04);
    expect(toRawP256PublicKey(point)).toEqual(point);
    expect(p256PointToSpki(point)).toEqual(spki);
  });

  it('rejects compressed points and other curves', () => {
    expect(() => toRawP256PublicKey(new Uint8Array(33).fill(2))).toThrow(TypeError);
    const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-384' });
    const spki = Uint8Array.from(publicKey.export({ format: 'der', type: 'spki' }));
    expect(() => toRawP256PublicKey(spki)).toThrow(TypeError);
    expect(() => p256PointToSpki(new Uint8Array(64))).toThrow(TypeError);
  });
});
