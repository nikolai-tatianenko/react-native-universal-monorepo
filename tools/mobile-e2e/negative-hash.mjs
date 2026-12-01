import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [platform, device] = process.argv.slice(2);
if (!['android', 'ios'].includes(platform) || !device || process.argv.length !== 4)
  throw new Error(
    'Usage: negative-hash.mjs android|ios <booted-device-id> (Release app already installed)',
  );
const root = fileURLToPath(new URL('../../', import.meta.url));
const directory = join(root, '.qualitygate/mobile-e2e', platform, 'negative');
mkdirSync(directory, { recursive: true });
const expected = '95606c4ce163de297628bad2015111fd2200cd91b67729ba28fc7b9752b623c3';
const wrong = '0'.repeat(64);
const original = readFileSync(join(root, 'apps/mobile/expo/.maestro/device-lab.yaml'), 'utf8');
if (!original.includes(expected))
  throw new Error('The runtime flow no longer contains the known SHA-256 vector');
const flow = join(directory, 'wrong-hash.yaml');
const report = join(directory, 'report.xml');
writeFileSync(flow, original.replaceAll(expected, wrong));
// Remove a previous report so a failed launch cannot borrow a historical assertion failure.
writeFileSync(report, '');
const result = spawnSync(
  'maestro',
  [
    '--device',
    device,
    'test',
    '--format',
    'JUNIT',
    '--output',
    report,
    '--test-output-dir',
    join(directory, 'artifacts'),
    '--debug-output',
    join(directory, 'debug'),
    flow,
  ],
  { cwd: root, stdio: 'inherit', timeout: 300000 },
);
const xml = readFileSync(report, 'utf8');
const passed =
  result.status === 1 && new RegExp(`<failure[^>]*>Assertion is false:[^<]*${wrong}`).test(xml);
writeFileSync(
  join(directory, 'proof.json'),
  JSON.stringify(
    {
      passed,
      platform,
      device,
      exit: result.status,
      signal: result.signal,
      expectedFailure: `Assertion is false: "${wrong}" is visible`,
      report: '.qualitygate/mobile-e2e/' + platform + '/negative/report.xml',
    },
    null,
    2,
  ) + '\n',
);
if (!passed)
  throw new Error(
    'Wrong-hash flow must fail specifically at the changed SHA-256 assertion; inspect negative/report.xml',
  );
console.log('Verified: the real runtime flow rejects a changed expected SHA-256 hash.');
