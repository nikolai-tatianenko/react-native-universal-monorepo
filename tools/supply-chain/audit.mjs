import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { registryEntries, checkDate } from './age.mjs';

const root = new URL('../../', import.meta.url);
const entries = registryEntries(parse(await readFile(new URL('pnpm-lock.yaml', root), 'utf8')));
const names = [...new Set(entries.map(({ name }) => name))];
const metadata = new Map();
const errors = [];
const now = Date.now();
// Fixed concurrency avoids a registry request stampede; failures never count as passes.
let next = 0;
await Promise.all(
  Array.from({ length: 8 }, async () => {
    while (next < names.length) {
      const name = names[next++];
      try {
        const response = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`, {
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const body = await response.json();
        metadata.set(name, body.time);
      } catch (error) {
        errors.push({ name, error: error instanceof Error ? error.message : String(error) });
      }
    }
  }),
);
const packages = entries.map((entry) => checkDate(entry, metadata.get(entry.name), now));
const blocked = packages.filter(({ status }) => status !== 'ok');
const report = {
  checkedAt: new Date(now).toISOString(),
  minimumReleaseAge: 10080,
  packages,
  errors,
};
await mkdir(new URL('.qualitygate/', root), { recursive: true });
await writeFile(
  new URL('.qualitygate/package-age.json', root),
  JSON.stringify(report, null, 2) + '\n',
);
console.log(
  `Package age: ${packages.length} registry versions checked; ${blocked.length} blocked; ${errors.length} registry errors.`,
);
for (const item of blocked)
  console.log(
    `${item.name}@${item.version}: ${item.status} (${item.published ?? 'missing publish date'})`,
  );
console.log('Report: .qualitygate/package-age.json');
if (blocked.length || errors.length) process.exitCode = 1;
