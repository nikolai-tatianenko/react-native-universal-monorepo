import { describe, expect, it } from 'vitest';
import { resolveCornerRadius } from './corner-radius';

describe('resolveCornerRadius', () => {
  it('takes style.borderRadius when no cornerRadius is given', () => {
    expect(resolveCornerRadius(undefined, { borderRadius: 16 })).toBe(16);
  });

  it('lets an explicit cornerRadius win over the style', () => {
    expect(resolveCornerRadius(8, { borderRadius: 16 })).toBe(8);
    expect(resolveCornerRadius(0, { borderRadius: 16 })).toBe(0);
  });

  it('merges style arrays like React Native: the last borderRadius wins', () => {
    expect(
      resolveCornerRadius(undefined, [{ borderRadius: 4 }, [null, { borderRadius: 12 }], false]),
    ).toBe(12);
    expect(resolveCornerRadius(undefined, [{ borderRadius: 4 }, { height: 96 }])).toBe(4);
  });

  it('passes nothing for missing, percentage or invalid radii', () => {
    expect(resolveCornerRadius(undefined, undefined)).toBeUndefined();
    expect(resolveCornerRadius(undefined, { height: 96 })).toBeUndefined();
    expect(resolveCornerRadius(undefined, { borderRadius: '50%' })).toBeUndefined();
    expect(resolveCornerRadius(-1, undefined)).toBeUndefined();
    expect(resolveCornerRadius(Number.NaN, undefined)).toBeUndefined();
  });
});
