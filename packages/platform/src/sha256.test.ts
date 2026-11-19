import { describe, expect, it } from 'vitest';
import { SHA256_VECTORS, sha256Hex } from './sha256';

describe('sha256Hex (portable reference)', () => {
  it.each(SHA256_VECTORS)('hashes %j', (input, expected) => {
    expect(sha256Hex(input)).toBe(expected);
  });
});
