import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkCompatibility } from './compatibility.mjs';
import { promisify } from 'node:util';
import { parse } from 'yaml';

const exec = promisify(execFile);
const workspace = new URL('../../', import.meta.url);

test('compatibility CLI accepts the workspace and rejects duplicate React, CSS drift and manifest mismatch', async () => {
  const root = await mkdtemp(join(tmpdir(), 'uds-sdk-compatibility-'));
  try {
    await mkdir(join(root, 'apps/mobile/expo'), { recursive: true });
    await symlink(
      fileURLToPath(new URL('node_modules', workspace)),
      join(root, 'node_modules'),
      'dir',
    );
    const lock = parse(await readFile(new URL('pnpm-lock.yaml', workspace), 'utf8'));
    const mobile = JSON.parse(
      await readFile(new URL('apps/mobile/expo/package.json', workspace), 'utf8'),
    );
    const lockPath = join(root, 'pnpm-lock.yaml');
    const mobilePath = join(root, 'apps/mobile/expo/package.json');
    const run = () => checkCompatibility(pathToFileURL(`${root}/`));
    await writeFile(lockPath, JSON.stringify(lock));
    await writeFile(mobilePath, JSON.stringify(mobile));
    await run();
    const { stdout } = await exec(process.execPath, [
      fileURLToPath(new URL('compatibility.mjs', import.meta.url)),
    ]);
    assert.match(stdout, /SDK 58 compatibility/);
    assert.ok(
      JSON.parse(await readFile(join(root, '.qualitygate/sdk-compatibility.json'), 'utf8')).checked
        .length > 0,
    );

    lock.packages['react@19.3.1'] = {};
    await writeFile(lockPath, JSON.stringify(lock));
    await assert.rejects(run(), /All consumers must share React/);
    delete lock.packages['react@19.3.1'];
    delete lock.packages['lightningcss@1.30.1'];
    lock.packages['lightningcss@1.33.0'] = {};
    await writeFile(lockPath, JSON.stringify(lock));
    await assert.rejects(run(), /NativeWind requires lightningcss 1.30.1/);

    delete lock.packages['lightningcss@1.33.0'];
    lock.packages['lightningcss@1.30.1'] = {};
    await writeFile(lockPath, JSON.stringify(lock));
    mobile.dependencies['react-native-gesture-handler'] = '^3.5.0';
    await writeFile(mobilePath, JSON.stringify(mobile));
    await assert.rejects(run(), /outside the mobile manifest range/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
