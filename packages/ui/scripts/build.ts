/**
 * Publish build: src/ -> dist/ (ESM .js + .d.ts), one output file per source file.
 *
 * Platform variants stay separate files (`color-scheme.js` + `color-scheme.native.js`), so the
 * consumer's bundler picks one exactly as it does for source: Metro prefers `.native` / `.ios` /
 * `.android`, a react-native-web config prefers `.web`. Relative imports are then made explicit
 * (`./cn` -> `./cn.js`, `./button` -> `./button/index.js`) so Node ESM and strict bundlers resolve
 * them, except where a variant exists: those stay extensionless, or every platform would get the
 * default file.
 *
 * The workspace never reads dist/: it consumes src/ (ADR 0001). Only `publishConfig` points here.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Platform suffixes a bundler may prefer over the plain file. */
export const PLATFORM_SUFFIXES = ['native', 'ios', 'android', 'web'] as const;

/**
 * The explicit form of a relative specifier, or the specifier unchanged when it must stay
 * extensionless (a platform variant exists) or cannot be resolved.
 *
 * @param specifier - The import as written, e.g. `./lib/cn`.
 * @param fromDir - Directory of the importing output file.
 * @param exists - File existence check (injectable for tests).
 */
export function explicitSpecifier(
  specifier: string,
  fromDir: string,
  exists: (path: string) => boolean = existsSync,
): string {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) return specifier;
  if (/\.(c|m)?js$|\.json$|\.css$/.test(specifier)) return specifier;
  const base = join(fromDir, specifier);
  for (const [stem, written] of [
    [base, specifier],
    [join(base, 'index'), `${specifier}/index`],
  ] as const) {
    if (!exists(`${stem}.js`)) continue;
    const hasVariant = PLATFORM_SUFFIXES.some((suffix) => exists(`${stem}.${suffix}.js`));
    return hasVariant ? specifier : `${written}.js`;
  }
  return specifier;
}

/** Static `from '...'`, side-effect `import '...'` and dynamic `import('...')` specifiers. */
const SPECIFIER = /(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.\.?\/[^'"]*)\2/g;

/**
 * Rewrite every relative specifier in an emitted `.js` or `.d.ts` file.
 *
 * @param code - The emitted file contents.
 * @param fromDir - Directory of that file.
 * @param exists - File existence check (injectable for tests).
 */
export function rewriteSpecifiers(
  code: string,
  fromDir: string,
  exists: (path: string) => boolean = existsSync,
): string {
  return code.replace(
    SPECIFIER,
    (_, lead: string, quote: string, specifier: string) =>
      `${lead}${quote}${explicitSpecifier(specifier, fromDir, exists)}${quote}`,
  );
}

function outputFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return outputFiles(path);
    return /\.(js|d\.ts)$/.test(entry.name) ? [path] : [];
  });
}

function build() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const dist = join(root, 'dist');
  rmSync(dist, { recursive: true, force: true });
  const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
  execFileSync(process.execPath, [tsc, '-p', join(root, 'tsconfig.build.json')], {
    stdio: 'inherit',
  });
  for (const file of outputFiles(dist)) {
    const code = readFileSync(file, 'utf8');
    const next = rewriteSpecifiers(code, dirname(file));
    if (next !== code) writeFileSync(file, next);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build();
