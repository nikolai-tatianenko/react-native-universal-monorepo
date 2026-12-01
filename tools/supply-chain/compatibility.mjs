import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { parse } from 'yaml';
import semver from 'semver';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function checkCompatibility(root) {
  const json = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
  const lock = parse(await readFile(new URL('pnpm-lock.yaml', root), 'utf8'));
  const versions = (name) =>
    Object.keys(lock.packages)
      .filter((key) => key.startsWith(`${name}@`))
      .map((key) => key.slice(name.length + 1));
  assert.deepEqual(versions('react'), ['19.3.0'], 'All consumers must share React 19.3.0');
  assert.deepEqual(versions('react-dom'), ['19.3.0'], 'React DOM must match React');
  assert.deepEqual(versions('lightningcss'), ['1.30.1'], 'NativeWind requires lightningcss 1.30.1');
  const expo = await json('node_modules/expo/package.json');
  assert.equal(semver.major(expo.version), 58, 'Stay on Expo SDK 58');
  assert.deepEqual(versions('expo'), [expo.version], 'Use one Expo SDK patch');
  const bundled = await json('node_modules/expo/bundledNativeModules.json');
  const mobile = await json('apps/mobile/expo/package.json');
  const checked = [];
  for (const name of Object.keys(mobile.dependencies)) {
    if (!bundled[name]) continue;
    const installed = await json(`node_modules/${name}/package.json`);
    assert.ok(
      semver.satisfies(installed.version, bundled[name]),
      `${name}@${installed.version} is outside SDK 58 range ${bundled[name]}`,
    );
    assert.ok(
      semver.satisfies(installed.version, mobile.dependencies[name]),
      `${name}@${installed.version} is outside the mobile manifest range`,
    );
    checked.push({ name, version: installed.version, sdkRange: bundled[name] });
  }
  await mkdir(new URL('.qualitygate/', root), { recursive: true });
  const report = { expo: expo.version, react: '19.3.0', lightningcss: '1.30.1', checked };
  await writeFile(
    new URL('.qualitygate/sdk-compatibility.json', root),
    JSON.stringify(report, null, 2) + '\n',
  );
  return report;
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const report = await checkCompatibility(new URL('../../', import.meta.url));
  console.log(
    `SDK 58 compatibility: ${report.checked.length} bundled dependencies verified; React/React DOM 19.3.0; lightningcss 1.30.1.`,
  );
}
