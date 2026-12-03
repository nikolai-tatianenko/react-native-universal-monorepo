// Runs the native unit tests of @universal-ds/native-secure:
//   node scripts/native-test.mjs swift     swift test (UdsSecureCore, XCTest)
//   node scripts/native-test.mjs android   Gradle JVM tests (P256Codec, SecureCode, vectors)
//
// A missing toolchain is reported and skipped (exit 0), so Linux CI without
// Swift or a machine without Gradle still passes the tests gate; a toolchain
// that is present but fails, fails. Set GRADLE to a Gradle binary when
// `gradle` is not on PATH.
//
// Swift runs through `xcrun` so the compiler always matches the selected SDK:
// a Command Line Tools `swift` first on PATH (as the pre-push hook sets it)
// cannot read the newer Xcode SDK. XCTest ships only with Xcode, so a
// DEVELOPER_DIR pointing at the Command Line Tools is dropped for this run.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const pkg = fileURLToPath(new URL('..', import.meta.url));
const suites = {
  swift: {
    bin: 'xcrun',
    args: ['swift', 'test', '--package-path', 'ios/UdsSecureCore'],
  },
  android: { bin: process.env.GRADLE ?? 'gradle', args: ['-p', 'android/jvm-test', 'test'] },
};

const suite = suites[process.argv[2]];
if (!suite || process.argv.length > 3) {
  throw new Error('Usage: node scripts/native-test.mjs swift|android');
}
if (process.argv[2] === 'swift' && process.platform !== 'darwin') {
  console.log('native-secure: skipping Swift tests (Security.framework needs macOS).');
  process.exit(0);
}

const env = { ...process.env };
if (process.argv[2] === 'swift' && env.DEVELOPER_DIR?.includes('CommandLineTools')) {
  delete env.DEVELOPER_DIR;
  delete env.SDKROOT;
}
const result = spawnSync(suite.bin, suite.args, { cwd: pkg, stdio: 'inherit', env });
if (result.error?.code === 'ENOENT') {
  console.log(`native-secure: skipping ${process.argv[2]} tests (${suite.bin} not found).`);
  process.exit(0);
}
if (result.error) throw result.error;
process.exit(result.status ?? 1);
