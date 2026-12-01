import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const root = join(import.meta.dirname, '../../..');
const apps = join(root, 'apps');

/** Where each app runs. The folder under apps/, the Nx tag and the `check:<group>` script share it. */
const GROUPS = ['web', 'desktop', 'mobile', 'browser'] as const;

/** Every target a group check runs; Nx skips the ones a project does not have. */
const TARGETS = 'lint lint-native typecheck test build build-storybook export';

interface Manifest {
  name: string;
  nx?: { name?: string; tags?: string[] };
}

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const dirs = (path: string) =>
  readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'node_modules')
    .map((entry) => entry.name)
    .sort();

describe('apps/ layout', () => {
  it('holds one folder per group, plus e2e that tests them all', () => {
    expect(dirs(apps)).toEqual([...GROUPS, 'e2e'].sort());
  });

  it.each(GROUPS)('every app in apps/%s is an Nx app tagged with its group', (group) => {
    const names = dirs(join(apps, group));
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      const manifest = join(apps, group, name, 'package.json');
      expect(existsSync(manifest), `${group}/${name} has a package.json`).toBe(true);
      const tags = (read(manifest) as Manifest).nx?.tags ?? [];
      expect(tags, `${group}/${name}`).toEqual(
        expect.arrayContaining(['type:app', `platform:${group}`]),
      );
    }
  });

  it('pnpm installs every group and e2e, and nothing else under apps/', () => {
    const workspace = parse(readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8')) as {
      packages: string[];
    };
    const listed = workspace.packages.filter((glob) => glob.startsWith('apps/'));
    expect(listed.sort()).toEqual([...GROUPS.map((g) => `apps/${g}/*`), 'apps/e2e'].sort());
  });

  // A new app dropped into a group folder is picked up by its group check and by `pnpm gate`
  // (which runs every project) without editing either.
  it.each(GROUPS)('check:%s runs every target of the group, selected by tag', (group) => {
    const { scripts } = read(join(root, 'package.json')) as { scripts: Record<string, string> };
    expect(scripts[`check:${group}`]).toBe(
      `nx run-many -t ${TARGETS} -p tag:platform:${group} --output-style=static`,
    );
  });
});
