// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { explicitSpecifier, rewriteSpecifiers } from './build.ts';

const files = (...paths: string[]) => {
  const set = new Set(paths);
  return (path: string) => set.has(path);
};

describe('explicitSpecifier', () => {
  const exists = files(
    '/d/lib/cn.js',
    '/d/components/button/index.js',
    '/d/theme/color-scheme.js',
    '/d/theme/color-scheme.native.js',
    '/d/theme/picker.js',
    '/d/theme/picker.web.js',
    '/d/variant/index.js',
    '/d/variant/index.ios.js',
  );

  it('adds .js to a file and /index.js to a directory', () => {
    expect(explicitSpecifier('./lib/cn', '/d', exists)).toBe('./lib/cn.js');
    expect(explicitSpecifier('../button', '/d/components/x', exists)).toBe('../button/index.js');
  });

  it('leaves platform variants extensionless, so the bundler still chooses', () => {
    expect(explicitSpecifier('./color-scheme', '/d/theme', exists)).toBe('./color-scheme');
    expect(explicitSpecifier('./picker', '/d/theme', exists)).toBe('./picker');
    expect(explicitSpecifier('./variant', '/d', exists)).toBe('./variant');
  });

  it('leaves packages, explicit and unknown paths alone', () => {
    expect(explicitSpecifier('react-native', '/d', exists)).toBe('react-native');
    expect(explicitSpecifier('./lib/cn.js', '/d', exists)).toBe('./lib/cn.js');
    expect(explicitSpecifier('./missing', '/d', exists)).toBe('./missing');
  });
});

describe('rewriteSpecifiers', () => {
  it('rewrites static, re-export, side-effect and type imports', () => {
    const exists = files('/d/a.js', '/d/b.js', '/d/c.js', '/d/e.js');
    const code = [
      "import { a } from './a';",
      'export * from "./b";',
      "import './c';",
      "type E = import('./e').E;",
      "import { View } from 'react-native';",
    ].join('\n');
    expect(rewriteSpecifiers(code, '/d', exists)).toBe(
      [
        "import { a } from './a.js';",
        'export * from "./b.js";',
        "import './c.js';",
        "type E = import('./e.js').E;",
        "import { View } from 'react-native';",
      ].join('\n'),
    );
  });
});

/** Needs dist/ (the Nx test target depends on build). */
describe('the packed tarball', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');

  it('holds only the build output, styles.css, README and LICENSE, with dist entry points', () => {
    expect(existsSync(join(root, 'dist/index.js')), 'run the build first').toBe(true);
    const out = mkdtempSync(join(tmpdir(), 'universal-ds-pack-'));
    try {
      const pack = spawnSync('pnpm', ['pack', '--json', '--pack-destination', out], {
        cwd: root,
        encoding: 'utf8',
      });
      expect(pack.status, pack.stderr).toBe(0);
      const { filename, files: packed } = JSON.parse(pack.stdout) as {
        filename: string;
        files: { path: string }[];
      };
      const paths = packed.map((file) => file.path).sort();

      const outside = paths.filter((path) => !path.startsWith('dist/'));
      expect(outside).toEqual(['LICENSE', 'README.md', 'package.json', 'styles.css']);
      expect(paths.filter((path) => /\.(test|stories)\./.test(path))).toEqual([]);
      for (const path of [
        'dist/index.js',
        'dist/index.d.ts',
        'dist/theme/color-scheme.js',
        'dist/theme/color-scheme.native.js',
        'dist/theme/color-scheme.native.d.ts',
      ]) {
        expect(paths).toContain(path);
      }

      const extract = spawnSync('tar', ['-xzf', filename, '-C', out, 'package/package.json'], {
        encoding: 'utf8',
      });
      expect(extract.status, extract.stderr).toBe(0);
      const manifest = JSON.parse(readFileSync(join(out, 'package/package.json'), 'utf8')) as {
        main: string;
        types: string;
        exports: Record<string, unknown>;
        dependencies: Record<string, string>;
      };
      expect(manifest.main).toBe('./dist/index.js');
      expect(manifest.types).toBe('./dist/index.d.ts');
      expect(manifest.exports['.']).toEqual({
        types: './dist/index.d.ts',
        default: './dist/index.js',
      });
      expect(JSON.stringify(manifest)).not.toContain('./src/');
      expect(JSON.stringify(manifest.dependencies)).not.toContain('workspace:');
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  it('imports the default variant explicitly and keeps the platform split', () => {
    const theme = readFileSync(join(root, 'dist/theme/index.js'), 'utf8');
    expect(theme).toMatch(/from '\.\/color-scheme'/);
    const index = readFileSync(join(root, 'dist/index.js'), 'utf8');
    expect(index).toContain("from './lib/cn.js'");
    expect(index).toContain("from './components/button/index.js'");
  });
});
