import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, copyFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const runner = new URL('../../apps/mobile/expo/scripts/maestro.mjs', import.meta.url);

async function fixture(info, devices, abi, check) {
  const root = await mkdtemp(join(tmpdir(), 'uds-maestro-'));
  try {
    const scripts = join(root, 'apps/mobile/expo/scripts');
    const artifacts = join(root, 'apps/mobile/expo/dist-native/android');
    const bin = join(root, 'bin');
    await Promise.all([scripts, artifacts, bin].map((path) => mkdir(path, { recursive: true })));
    await copyFile(runner, join(scripts, 'maestro.mjs'));
    await writeFile(join(artifacts, 'build-info.json'), JSON.stringify(info));
    await writeFile(join(artifacts, 'app-release.apk'), 'fixture');
    const calls = join(root, 'calls.jsonl');
    const command = `#!${process.execPath}\nimport { appendFileSync } from 'node:fs';\nappendFileSync(process.env.CALLS, JSON.stringify(process.argv.slice(2))+'\\n');\nif (process.argv[2]==='devices') console.log(process.env.DEVICES);\nelse if (process.argv.includes('getprop')) console.log(process.env.ABI);\nelse throw new Error('Unexpected side effect: '+process.argv.slice(2).join(' '));\n`;
    await writeFile(join(bin, 'adb'), command, { mode: 0o755 });
    await check(() =>
      exec(process.execPath, [join(scripts, 'maestro.mjs'), 'android', '--skip-build'], {
        env: {
          ...process.env,
          PATH: `${bin}:${process.env.PATH}`,
          ANDROID_SERIAL: '',
          CALLS: calls,
          DEVICES: devices,
          ABI: abi,
        },
      }),
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
const release = { platform: 'android', variant: 'Release', abis: ['arm64-v8a'] };

test('rejects a dev-launcher Debug artifact before inspecting or installing a device', async () => {
  await fixture({ ...release, variant: 'Debug' }, '', '', async (run) => {
    await assert.rejects(run(), /self-contained Release build/);
  });
});

test('refuses to install when multiple emulators are booted without explicit selection', async () => {
  await fixture(
    release,
    'emulator-5554\tdevice\nemulator-5556\tdevice',
    'arm64-v8a',
    async (run) => {
      await assert.rejects(run(), /Select one booted.*found 2/);
    },
  );
});

test('refuses to install an APK built for a different ABI', async () => {
  await fixture(release, 'emulator-5554\tdevice', 'x86_64', async (run) => {
    await assert.rejects(run(), /do not include device ABI x86_64/);
  });
});

test('does not automatically target a connected physical Android device', async () => {
  await fixture(release, 'physical-device\tdevice', 'arm64-v8a', async (run) => {
    await assert.rejects(run(), /Select one booted.*found 0/);
  });
});
