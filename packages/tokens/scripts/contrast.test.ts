/**
 * Accessibility gate: every semantic `<role>` / `<role>-foreground` pair, and
 * body text on surfaces, must meet WCAG 2.2 AA contrast in both themes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

interface TokenFile {
  color: Record<'light' | 'dark', Record<string, string>>;
}

const tokens = JSON.parse(
  await readFile(new URL('../dist/tokens.json', import.meta.url), 'utf8'),
) as TokenFile;

function luminance(hex: string): number {
  const n = hex.replace('#', '').slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const AA_TEXT = 4.5;

for (const mode of ['light', 'dark'] as const) {
  const c = tokens.color[mode];
  const pairs: [string, string][] = Object.keys(c)
    .filter((k) => k.endsWith('-foreground'))
    .map((fg) => [fg.replace(/-foreground$/, ''), fg]);
  pairs.push(
    ['background', 'foreground'],
    ['background', 'muted-foreground'],
    ['card', 'muted-foreground'],
  );

  for (const [bg, fg] of pairs) {
    test(`${mode}: ${fg} on ${bg} meets WCAG AA`, () => {
      const ratio = contrast(c[bg]!, c[fg]!);
      assert.ok(ratio >= AA_TEXT, `${fg} on ${bg} is ${ratio.toFixed(2)}:1 (needs ${AA_TEXT}:1)`);
    });
  }
}
