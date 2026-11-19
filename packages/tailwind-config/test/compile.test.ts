/**
 * Contract tests for the shared Tailwind entry points:
 *  - web.css compiles with Tailwind v4 and exposes design-system utilities only
 *  - native.css compiles with Tailwind v4 AND react-native-css (NativeWind v5),
 *    with semantic colors resolved per color scheme.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compile as compileTailwind } from '@tailwindcss/node';
import { compile as compileNative } from 'react-native-css/compiler';

const base = new URL('..', import.meta.url).pathname;
const CANDIDATES = [
  'bg-primary',
  'text-primary-foreground',
  'rounded-lg',
  'p-4',
  'shadow-md',
  'text-sm',
  'dark:bg-card',
  'bg-blue-500',
  'bg-brand-500',
  'web:hover:opacity-90',
  'native:opacity-80',
];

async function build(entry: string) {
  const css = await readFile(base + entry, 'utf8');
  const compiler = await compileTailwind(css, { base, onDependency: () => undefined });
  return compiler.build(CANDIDATES);
}

test('web.css: semantic utilities resolve to runtime CSS variables', async () => {
  const css = await build('web.css');
  assert.match(css, /\.bg-primary\s*{\s*background-color: var\(--nt-primary\)/);
  assert.match(css, /--nt-primary: #[0-9a-f]{6}/);
  assert.match(css, /\[data-theme='dark'\]/);
});

test('web.css: utilities are unlayered so they beat react-native-web resets', async () => {
  const css = await build('web.css');
  const layered = /@layer utilities\s*{[\s\S]*?\.bg-primary/.exec(css);
  assert.equal(layered, null, 'utilities must not be inside @layer utilities');
  assert.match(css, /\.bg-primary/);
});

test('web.css: Tailwind default palette is replaced by design-system colors', async () => {
  const css = await build('web.css');
  assert.doesNotMatch(css, /\.bg-blue-500/);
  assert.match(css, /\.bg-brand-500\s*{\s*background-color: var\(--color-brand-500\)/);
});

test('web.css: dark variant supports both OS preference and data-theme', async () => {
  const css = await build('web.css');
  assert.match(css, /\.dark\\:bg-card:where\(\[data-theme='dark'\]/);
  assert.match(css, /prefers-color-scheme: dark/);
});

test('web.css: platform variants match NativeWind semantics', async () => {
  const css = await build('web.css');
  assert.match(css, /@supports selector\(div > div\)[\s\S]*web\\:hover\\:opacity-90/);
  assert.match(css, /@media native[\s\S]*native\\:opacity-80/);
});

test('native.css: compiles to a React Native stylesheet with light/dark variables', async () => {
  const css = await build('native.css');
  const { stylesheet } = compileNative(css, {});
  const sheet = stylesheet() as { s: [string, unknown][]; vr: [string, unknown][] };
  const classes = new Set(sheet.s.map(([name]) => name));
  for (const c of ['bg-primary', 'rounded-lg', 'p-4', 'shadow-md']) assert.ok(classes.has(c), c);

  const vars = new Map(sheet.vr);
  const primary = JSON.stringify(vars.get('nt-primary'));
  assert.match(primary, /prefers-color-scheme","dark"/, 'nt-primary must have a dark value');
});
