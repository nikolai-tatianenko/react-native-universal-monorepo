import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, writeFile, readFile, rm, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const cli = fileURLToPath(new URL('./ktlint.mjs', import.meta.url));

test('verified ktlint accepts real sources and detects deliberate Kotlin violations', async () => {
  await exec(process.execPath, [cli]);
  const { stdout } = await exec(process.execPath, [cli, '--self-test']);
  assert.match(stdout, /valid Kotlin passes; deliberate spacing violations fail/);
});

test('a corrupt cached jar fails before Java can execute', async () => {
  const cache = await mkdtemp(join(tmpdir(), 'uds-ktlint-corrupt-'));
  try {
    await writeFile(join(cache, 'ktlint-1.8.0.jar'), 'invalid cached bytes');
    await assert.rejects(
      exec(process.execPath, [cli], {
        env: { ...process.env, KTLINT_CACHE_DIR: cache, JAVA_HOME: join(cache, 'no-java') },
      }),
      /SHA-256 mismatch; refusing to execute/,
    );
  } finally {
    await rm(cache, { recursive: true, force: true });
  }
});

test('unknown arguments fail before downloading or invoking Java', async () => {
  await assert.rejects(exec(process.execPath, [cli, '--skip-lint']), /Usage:/);
});

async function withDownloadFixture(bodyFile, status, check) {
  const directory = await mkdtemp(join(tmpdir(), 'uds-ktlint-download-'));
  try {
    const cache = join(directory, 'cache');
    const loader = join(directory, 'transport.mjs');
    await writeFile(
      loader,
      `import { readFile } from 'node:fs/promises';
globalThis.fetch = async () => new Response(process.env.KTLINT_TEST_RESPONSE_FILE ? await readFile(process.env.KTLINT_TEST_RESPONSE_FILE) : 'unavailable', { status: Number(process.env.KTLINT_TEST_STATUS) });
`,
    );
    const options = {
      env: {
        ...process.env,
        KTLINT_CACHE_DIR: cache,
        KTLINT_TEST_RESPONSE_FILE: bodyFile ?? '',
        KTLINT_TEST_STATUS: String(status),
      },
    };
    const run = () =>
      exec(process.execPath, ['--import', pathToFileURL(loader).href, cli, '--self-test'], options);
    await check({ run, jar: join(cache, 'ktlint-1.8.0.jar'), directory });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test('cold-cache download is verified, atomically cached and executed by the real JVM', async () => {
  const trusted = join(
    resolve(
      fileURLToPath(new URL('../../', import.meta.url)),
      process.env.KTLINT_CACHE_DIR ?? '.cache/native-lint',
    ),
    'ktlint-1.8.0.jar',
  );
  await withDownloadFixture(trusted, 200, async ({ run, jar }) => {
    const { stdout } = await run();
    assert.match(stdout, /deliberate spacing violations fail/);
    assert.deepEqual(await readFile(jar), await readFile(trusted));
  });
});

test('a corrupt download is rejected before it is written to cache', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'uds-ktlint-response-'));
  try {
    const response = join(directory, 'bad.jar');
    await writeFile(response, 'modified download');
    await withDownloadFixture(response, 200, async ({ run, jar }) => {
      await assert.rejects(run(), /SHA-256 mismatch/);
      await assert.rejects(access(jar), { code: 'ENOENT' });
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('HTTP failure does not create an executable cache entry', async () => {
  await withDownloadFixture(undefined, 503, async ({ run, jar }) => {
    await assert.rejects(run(), /download failed: HTTP 503/);
    await assert.rejects(access(jar), { code: 'ENOENT' });
  });
});

test('a verified JAR does not turn a missing Java runtime into a pass', async () => {
  await assert.rejects(
    exec(process.execPath, [cli], {
      env: { ...process.env, JAVA_HOME: '/nonexistent-universal-ds-java' },
    }),
    /ktlint needs Java 17/,
  );
});
