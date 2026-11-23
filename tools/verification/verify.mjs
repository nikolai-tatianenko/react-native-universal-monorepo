import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const reportDirectory = resolve(root, '.qualitygate');
mkdirSync(reportDirectory, { recursive: true });
const mode = process.argv[2];
let args;
if (mode === 'coverage') {
  const files = ['tools/dashboard/src', 'tools/supply-chain', 'tools/native-lint'].flatMap((dir) =>
    readdirSync(resolve(root, dir))
      .filter((name) => /\.test\.(?:ts|mjs)$/.test(name))
      .map((name) => `${dir}/${name}`),
  );
  args = [
    '--experimental-test-coverage',
    '--test-coverage-exclude=**/*.test.*',
    '--test-coverage-lines=80',
    '--test-coverage-branches=70',
    '--test-coverage-functions=80',
    '--test',
    '--test-concurrency=1',
    ...files,
  ];
} else if (mode === 'tests')
  args = [
    '--test',
    '--test-concurrency=1',
    ...readdirSync(resolve(root, 'tools/dashboard/src'))
      .filter((name) => name.endsWith('.test.ts'))
      .map((name) => `tools/dashboard/src/${name}`),
  ];
else if (mode === 'visual') args = ['--test', 'tools/dashboard/src/view.test.ts'];
else throw new Error('Usage: verify.mjs tests|coverage|visual');

// Nx sets FORCE_COLOR and NO_COLOR together. Test child processes use one deterministic policy.
const childEnv = {
  ...process.env,
  FORCE_COLOR: '0',
  NODE_V8_COVERAGE: resolve(reportDirectory, 'dashboard-coverage'),
};
delete childEnv.NO_COLOR;
let output;
let passed = false;
try {
  output = execFileSync(process.execPath, args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: childEnv,
  });
  passed = true;
} catch (error) {
  output = `${error.stdout ?? ''}\n${error.stderr ?? error.message}`;
  process.exitCode = 1;
}
writeFileSync(resolve(reportDirectory, `dashboard-${mode}.txt`), output);
writeFileSync(
  resolve(reportDirectory, `dashboard-${mode}.json`),
  JSON.stringify(
    {
      passed,
      baseline: mode === 'visual' ? 'tools/dashboard/src/fixtures/dashboard.txt' : undefined,
      report: `.qualitygate/dashboard-${mode}.txt`,
    },
    null,
    2,
  ) + '\n',
);
process.stdout.write(output);
