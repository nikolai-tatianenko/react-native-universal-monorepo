// Runs the native unit tests of @universal-ds/native-secure:
//   node scripts/native-test.mjs swift     swift test (UdsSecureCore, XCTest)
//   node scripts/native-test.mjs android   Gradle JVM tests (P256Codec, SecureCode, vectors)
//
// Android runs the Gradle wrapper committed in android/jvm-test (set GRADLE to
// use another Gradle). Swift is skipped off macOS (Security.framework). A
// missing toolchain (no Java, no xcrun) is reported and skipped locally, but
// fails when CI is set, so CI can never pass without running the vectors.
//
// Swift runs through `xcrun` so the compiler always matches the selected SDK:
// a Command Line Tools `swift` first on PATH (as the pre-push hook sets it)
// cannot read the newer Xcode SDK. XCTest ships only with Xcode, so a
// DEVELOPER_DIR pointing at the Command Line Tools is dropped for this run.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkg = fileURLToPath(new URL('..', import.meta.url));
const suites = {
  swift: {
    bin: 'xcrun',
    args: ['swift', 'test', '--package-path', 'ios/UdsSecureCore'],
  },
  android: {
    bin:
      process.env.GRADLE ??
      join(pkg, 'android/jvm-test', process.platform === 'win32' ? 'gradlew.bat' : 'gradlew'),
    args: ['-p', 'android/jvm-test', 'test'],
  },
};

const suite = suites[process.argv[2]];
if (!suite || process.argv.length > 3) {
  throw new Error('Usage: node scripts/native-test.mjs swift|android');
}
if (process.argv[2] === 'swift' && process.platform !== 'darwin') {
  console.log('native-secure: skipping Swift tests (Security.framework needs macOS).');
  process.exit(0);
}

/** Reports a missing toolchain: a skip locally, a failure in CI. */
function missing(what) {
  const ci = Boolean(process.env.CI) && process.env.CI !== 'false';
  console.log(`native-secure: ${ci ? 'FAILING' : 'skipping'} ${process.argv[2]} tests (${what}).`);
  process.exit(ci ? 1 : 0);
}

const env = { ...process.env };
if (process.argv[2] === 'android' && !env.JAVA_HOME) {
  const java = spawnSync('java', ['-version'], { stdio: 'ignore' });
  if (java.error?.code === 'ENOENT' || java.status !== 0) missing('no Java: set JAVA_HOME');
}
if (process.argv[2] === 'swift' && env.DEVELOPER_DIR?.includes('CommandLineTools')) {
  delete env.DEVELOPER_DIR;
  delete env.SDKROOT;
}
const result = spawnSync(suite.bin, suite.args, { cwd: pkg, stdio: 'inherit', env });
if (result.error?.code === 'ENOENT') missing(`${suite.bin} not found`);
if (result.error) throw result.error;
process.exit(result.status ?? 1);
