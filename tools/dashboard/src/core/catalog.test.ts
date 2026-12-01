import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { APPS } from './catalog.ts';

interface Manifest {
  scripts: Record<string, string>;
  nx?: { name?: string };
}

const appsDir = fileURLToPath(new URL('../../../../apps/', import.meta.url));
// apps/e2e holds a package.json; apps/web, apps/desktop, … are groups of apps.
const appDirs = readdirSync(appsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap((entry) => {
    const dir = join(appsDir, entry.name);
    if (existsSync(join(dir, 'package.json'))) return [dir];
    return readdirSync(dir, { withFileTypes: true })
      .filter((child) => child.isDirectory() && existsSync(join(dir, child.name, 'package.json')))
      .map((child) => join(dir, child.name));
  });
const projects = new Map(
  appDirs.map((dir): [string, Manifest] => {
    const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as Manifest;
    return [manifest.nx?.name ?? basename(dir), manifest];
  }),
);

describe('catalog', () => {
  it.each(APPS.flatMap((app) => [app.run, app.build]))('%s is a real target', (target) => {
    const [project = '', ...script] = target.split(':');
    expect(projects.get(project)?.scripts).toHaveProperty([script.join(':')]);
  });

  it('lists every app in apps/ except the e2e suite', () => {
    const listed = new Set(APPS.map((app) => app.run.split(':')[0]));
    expect([...listed].sort()).toEqual([...projects.keys()].filter((p) => p !== 'e2e').sort());
  });
});
