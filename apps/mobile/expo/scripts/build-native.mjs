#!/usr/bin/env node
/**
 * Native build used by the Nx targets `mobile:build-android` / `mobile:build-ios`
 * (and by the manual "Native builds" workflow). Compiles the C++ TurboModule
 * and the Swift/Kotlin Expo module into an installable app.
 *
 *   node scripts/build-native.mjs android|ios
 *
 * Environment:
 *   NATIVE_VARIANT  Debug (default) | Release
 *   ANDROID_ABIS    default "arm64-v8a,x86_64" (CI uses x86_64 only)
 *
 * Output: dist-native/<platform>/ (APK, or the simulator .app)
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const platform = process.argv[2];
const variant = process.env.NATIVE_VARIANT === 'Release' ? 'Release' : 'Debug';
const out = join(root, 'dist-native', platform ?? '');

function run(command, args, cwd = root) {
  console.log(`\n$ ${command} ${args.join(' ')}`);
  execFileSync(command, args, { cwd, stdio: 'inherit', env: { ...process.env, CI: '1' } });
}

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

if (platform !== 'android' && platform !== 'ios') fail('usage: build-native.mjs android|ios');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

if (platform === 'android') {
  if (!process.env.ANDROID_HOME && !process.env.ANDROID_SDK_ROOT) {
    fail('Android SDK not found: set ANDROID_HOME (Android Studio → SDK Manager shows the path).');
  }
  run('pnpm', ['exec', 'expo', 'prebuild', '--platform', 'android', '--no-install', '--clean']);
  const abis = process.env.ANDROID_ABIS ?? 'arm64-v8a,x86_64';
  const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
  run(
    gradlew,
    [`assemble${variant}`, `-PreactNativeArchitectures=${abis}`, '--no-daemon'],
    join(root, 'android'),
  );
  const apkDir = join(root, 'android/app/build/outputs/apk', variant.toLowerCase());
  const apks = readdirSync(apkDir).filter((file) => file.endsWith('.apk'));
  if (!apks.length) fail(`No APK produced in ${apkDir}`);
  for (const file of apks) {
    cpSync(join(apkDir, file), join(out, file));
  }
} else {
  if (process.platform !== 'darwin') fail('iOS builds need macOS with Xcode and CocoaPods.');
  run('pnpm', ['exec', 'expo', 'prebuild', '--platform', 'ios', '--clean']);
  run('xcodebuild', [
    '-workspace',
    'ios/universalds.xcworkspace',
    '-scheme',
    'universalds',
    '-configuration',
    variant,
    '-sdk',
    'iphonesimulator',
    '-destination',
    'generic/platform=iOS Simulator',
    '-derivedDataPath',
    'ios/build',
    // Ad-hoc "sign to run locally": no certificate or team is needed, but
    // Xcode then embeds the simulated entitlements (application-identifier).
    // Without them every Keychain call fails with errSecMissingEntitlement
    // (-34018), which breaks @universal-ds/native-secure on the Simulator.
    'CODE_SIGN_IDENTITY=-',
    'CODE_SIGNING_REQUIRED=NO',
    'build',
  ]);
  const app = join(root, `ios/build/Build/Products/${variant}-iphonesimulator/universalds.app`);
  if (!existsSync(app)) fail(`Expected ${app}`);
  cpSync(app, join(out, 'universalds.app'), { recursive: true });
}

writeFileSync(
  join(out, 'build-info.json'),
  JSON.stringify(
    {
      platform,
      variant,
      architecture: process.arch,
      abis:
        platform === 'android'
          ? (process.env.ANDROID_ABIS ?? 'arm64-v8a,x86_64').split(',')
          : undefined,
      builtAt: new Date().toISOString(),
    },
    null,
    2,
  ) + '\n',
);

console.log(`\n✔ ${platform} ${variant} build → ${out}`);
