import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../', import.meta.url));
const root = resolve(app, '../../..');
const platform = process.argv[2];
const args = process.argv.slice(3);
if (!['android', 'ios'].includes(platform) || args.some((arg) => arg !== '--skip-build')) {
  throw new Error('Usage: maestro.mjs android|ios [--skip-build]');
}
if (process.platform === 'win32' || (platform === 'ios' && process.platform !== 'darwin')) {
  throw new Error('Use macOS for iOS Maestro, and macOS/Linux (or WSL) for Android Maestro.');
}
function run(command, parameters, options = {}) {
  console.log(`$ ${command} ${parameters.join(' ')}`);
  return execFileSync(command, parameters, {
    cwd: root,
    stdio: 'inherit',
    timeout: 300000,
    ...options,
  });
}
function capture(command, parameters) {
  return execFileSync(command, parameters, { cwd: root, encoding: 'utf8', timeout: 30000 });
}
function select(items, requested, label) {
  const selected = requested
    ? items.find((id) => id === requested)
    : items.length === 1
      ? items[0]
      : undefined;
  if (!selected)
    throw new Error(
      `Select one booted ${label}; found ${items.length}. Set ${platform === 'android' ? 'ANDROID_SERIAL' : 'IOS_SIMULATOR_UDID'} explicitly when needed.`,
    );
  return selected;
}

if (!args.includes('--skip-build') && process.env.MOBILE_E2E_SKIP_BUILD !== '1') {
  run('pnpm', ['exec', 'nx', 'run', `mobile:build-${platform}`, '--output-style=static'], {
    timeout: 5400000,
    env: { ...process.env, NATIVE_VARIANT: 'Release' },
  });
}
const artifacts = join(app, 'dist-native', platform);
const metadata = join(artifacts, 'build-info.json');
if (!existsSync(metadata))
  throw new Error('No native build-info.json; build a Release app before --skip-build.');
const info = JSON.parse(readFileSync(metadata, 'utf8'));
if (info.platform !== platform || info.variant !== 'Release')
  throw new Error(
    'Maestro requires a self-contained Release build; rebuild with NATIVE_VARIANT=Release.',
  );
let device;
if (platform === 'android') {
  const devices = capture('adb', ['devices'])
    .split('\n')
    .flatMap((line) => {
      const match = /^(\S+)\s+device$/.exec(line.trim());
      return match ? [match[1]] : [];
    });
  const candidates = process.env.ANDROID_SERIAL
    ? devices
    : devices.filter((id) => id.startsWith('emulator-'));
  device = select(candidates, process.env.ANDROID_SERIAL, 'Android emulator/device');
  const abi = capture('adb', ['-s', device, 'shell', 'getprop', 'ro.product.cpu.abi']).trim();
  if (!info.abis?.includes(abi))
    throw new Error(`APK ABIs ${info.abis?.join(',')} do not include device ABI ${abi}`);
  const apks = readdirSync(artifacts).filter((file) => file.endsWith('.apk'));
  if (apks.length !== 1) throw new Error(`Expected one Release APK, found ${apks.length}`);
  run('adb', ['-s', device, 'install', '-r', join(artifacts, apks[0])]);
} else {
  if (info.architecture !== process.arch)
    throw new Error('Simulator artifact architecture differs from this Mac; rebuild locally.');
  const booted = JSON.parse(capture('xcrun', ['simctl', 'list', 'devices', 'booted', '--json']));
  const ids = Object.values(booted.devices)
    .flat()
    .filter((item) => item.state === 'Booted')
    .map((item) => item.udid);
  device = select(ids, process.env.IOS_SIMULATOR_UDID, 'iOS simulator');
  const binary = join(artifacts, 'universalds.app');
  if (!existsSync(binary)) throw new Error(`Missing ${binary}`);
  run('xcrun', ['simctl', 'install', device, binary]);
}
const report = join(root, '.qualitygate/mobile-e2e', platform);
const screenshots = join(
  resolve(root, process.env.MOBILE_E2E_SCREENSHOT_ROOT ?? 'docs/screenshots'),
  platform,
);
// Every flow that runs, with the screenshots it must produce (copied to docs/screenshots).
const flows = {
  'device-lab': [
    'device-lab-light',
    'device-lab-dark',
    'gallery-light',
    'gallery-dark',
    'native-gradient-light',
    'native-gradient-dark',
    'components-light',
    'dialog-light',
    'toast-light',
  ],
  'secure-vault': ['secure-vault'],
};
mkdirSync(report, { recursive: true });
mkdirSync(screenshots, { recursive: true });
run(
  'maestro',
  [
    '--device',
    device,
    'test',
    '--format',
    'JUNIT',
    '--output',
    join(report, 'report.xml'),
    '--test-output-dir',
    report,
    '--debug-output',
    join(report, 'debug'),
    ...Object.keys(flows).map((flow) => join(app, '.maestro', `${flow}.yaml`)),
  ],
  // Every flow runs in one Maestro session; device-lab alone takes about five minutes.
  { timeout: 1800000 },
);

const runDirectory = readdirSync(report)
  .filter((name) => /^\d{4}-\d{2}-\d{2}_/.test(name))
  .sort()
  .at(-1);
if (!runDirectory) throw new Error('Maestro produced no timestamped runtime artifacts');
for (const [flow, names] of Object.entries(flows)) {
  // Maestro versions differ: per-flow takeScreenshot/ folders, or one screenshots/ folder.
  const folders = [join(report, runDirectory, flow, 'takeScreenshot'), join(report, 'screenshots')];
  for (const name of names) {
    const source = folders.map((folder) => join(folder, `${name}.png`)).find(existsSync);
    if (!source)
      throw new Error(`Missing runtime screenshot ${name}.png in ${folders.join(' or ')}`);
    cpSync(source, join(screenshots, `${name}.png`));
  }
}
