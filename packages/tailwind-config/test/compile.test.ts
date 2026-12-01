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
  assert.match(css, /\.bg-primary\s*{\s*background-color: var\(--uds-primary\)/);
  assert.match(css, /--uds-primary: #[0-9a-f]{6}/);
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
  const primary = JSON.stringify(vars.get('uds-primary'));
  assert.match(primary, /prefers-color-scheme","dark"/, 'uds-primary must have a dark value');
});

test('native typography resolves to token line heights rather than multiplying rem lengths by font size', async () => {
  const baseTokens = JSON.parse(await readFile(base + '../tokens/src/base.json', 'utf8')) as {
    font: {
      size: Record<string, { $value: string }>;
      'line-height': Record<string, { $value: string }>;
    };
  };
  const typography = baseTokens.font;
  const sizes = Object.keys(typography.size).filter((name) => !name.startsWith('$'));
  const compiler = await compileTailwind(await readFile(base + 'native.css', 'utf8'), {
    base,
    onDependency: () => undefined,
  });
  const { stylesheet } = compileNative(compiler.build(sizes.map((name) => `text-${name}`)), {
    inlineRem: 16,
  });
  const sheet = stylesheet();
  // Exercise the installed runtime resolver, not a second implementation of its line-height math.
  const runtime: {
    lineHeight: (resolve: (value: unknown) => unknown, descriptor: unknown[]) => number | undefined;
  } = (await import(
    new URL('./native/styles/line-height.js', import.meta.resolve('react-native-css')).href
  )) as {
    lineHeight: (resolve: (value: unknown) => unknown, descriptor: unknown[]) => number | undefined;
  };
  for (const size of sizes) {
    const rules = new Map(sheet.s).get(`text-${size}`);
    assert.ok(rules, `Missing native typography class text-${size}`);
    const declarations = rules.flatMap((rule) => rule.d ?? []);
    const expectedHeight = typography['line-height'][size];
    assert.ok(expectedHeight, `Missing line-height token ${size}`);
    const fontSize = (
      declarations.find((value) => !Array.isArray(value) && 'fontSize' in value) as {
        fontSize: number;
      }
    ).fontSize;
    const descriptor = declarations.find(
      (value) => Array.isArray(value) && value[1] === 'lineHeight',
    ) as unknown[];
    const resolve = (value: unknown): unknown => {
      if (!Array.isArray(value)) return value;
      const descriptor = value as unknown[];
      if (descriptor[1] === 'var') {
        const parameters = descriptor[2] as unknown[];
        return parameters[0] === '__rn-css-em' ? fontSize : resolve(parameters[1]);
      }
      if (descriptor[1] === 'lineHeight') return runtime.lineHeight(resolve, descriptor);
      if (value[1] === 'em') return Number(value[2]) * fontSize;
      throw new Error(`Unexpected typography descriptor: ${JSON.stringify(value)}`);
    };
    assert.equal(resolve(descriptor[0]), parseFloat(expectedHeight.$value) * 16, size);
  }
});
