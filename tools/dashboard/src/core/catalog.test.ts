import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APPS } from './catalog.ts';

interface Manifest {
  scripts: Record<string, string>;
  nx?: { name?: string };
}

const appsDir = new URL('../../../../apps/', import.meta.url);
const projects = new Map(
  readdirSync(appsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry): [string, Manifest] => {
      const file = new URL(`${entry.name}/package.json`, appsDir);
      const manifest = JSON.parse(readFileSync(file, 'utf8')) as Manifest;
      return [manifest.nx?.name ?? entry.name, manifest];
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
