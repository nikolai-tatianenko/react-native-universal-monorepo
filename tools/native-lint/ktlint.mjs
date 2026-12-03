// Pinned Maven Central artifact: com.pinterest.ktlint:ktlint-cli:1.8.0:all.
// SHA-256 verified before every JVM invocation, including cached downloads.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const version = '1.8.0';
const checksum = '369ad2b789f95a011f807e1fcb690ccef80bd7cd014fd139e73ae82dcc0baeab';
const cache = resolve(root, process.env.KTLINT_CACHE_DIR ?? '.cache/native-lint');
const jar = join(cache, `ktlint-${version}.jar`);
const url = `https://repo.maven.apache.org/maven2/com/pinterest/ktlint/ktlint-cli/${version}/ktlint-cli-${version}-all.jar`;
const java = process.env.JAVA_HOME
  ? join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java')
  : 'java';
const mode = process.argv[2];
if (process.argv.length > 3 || (mode && !['--format', '--self-test'].includes(mode))) {
  throw new Error('Usage: node tools/native-lint/ktlint.mjs [--format|--self-test]');
}

function verify(bytes) {
  if (createHash('sha256').update(bytes).digest('hex') !== checksum) {
    throw new Error(`ktlint ${version}: SHA-256 mismatch; refusing to execute ${jar}`);
  }
}

let bytes;
try {
  bytes = await readFile(jar);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
if (!bytes) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`ktlint download failed: HTTP ${response.status}`);
  bytes = Buffer.from(await response.arrayBuffer());
  verify(bytes);
  await mkdir(dirname(jar), { recursive: true });
  const temporary = `${jar}.${process.pid}.tmp`;
  await writeFile(temporary, bytes);
  await rename(temporary, jar);
}
verify(bytes);

function run(args, options = {}) {
  const result = spawnSync(java, ['-jar', jar, ...args], {
    cwd: root,
    encoding: 'utf8',
    timeout: 120000,
    ...options,
  });
  if (result.error)
    throw new Error(`ktlint needs Java 17+; set JAVA_HOME. ${result.error.message}`, {
      cause: result.error,
    });
  return result;
}

if (mode === '--self-test') {
  const clean = run(['--stdin'], { input: 'package lintproof\n\nval answer = 42\n' });
  const broken = run(['--stdin'], { input: 'package lintproof\n\nval  answer=42\n' });
  if (
    clean.status !== 0 ||
    broken.status !== 1 ||
    !`${broken.stdout}${broken.stderr}`.includes('standard:')
  ) {
    throw new Error(
      `ktlint regression proof failed: clean=${clean.status}, broken=${broken.status}\n${clean.stdout}${clean.stderr}${broken.stdout}${broken.stderr}`,
    );
  }
  console.log('ktlint proof: valid Kotlin passes; deliberate spacing violations fail (exit 1).');
} else {
  // Every native package with Android sources (device, secure, ...).
  const nativeRoot = join(root, 'packages/native');
  const files = [];
  for (const pkg of (await readdir(nativeRoot)).sort()) {
    const directory = join(nativeRoot, pkg, 'android/src');
    let names;
    try {
      names = await readdir(directory, { recursive: true });
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') continue;
      throw error;
    }
    files.push(
      ...names
        .filter((name) => name.endsWith('.kt'))
        .sort()
        .map((name) => join(directory, name)),
    );
  }
  if (!files.length) throw new Error('No Kotlin source files found; refusing an empty lint pass');
  const result = run([...(mode === '--format' ? ['--format'] : []), ...files], {
    stdio: 'inherit',
  });
  process.exitCode = result.status ?? 1;
}
