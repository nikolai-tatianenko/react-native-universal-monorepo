import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registryEntries, checkDate } from './age.mjs';

test('audits scoped, transitive and optional registry entries but not local tarballs', () => {
  assert.deepEqual(
    registryEntries({
      packages: {
        '@scope/pkg@1.0.0': { resolution: { integrity: 'sha512-x' }, optional: true },
        'transitive@2.0.0(peer@1)': { resolution: { integrity: 'sha512-x' } },
        'local@file:tools/tool.tgz': {
          resolution: { integrity: 'sha512-x', tarball: 'file:tools/tool.tgz' },
        },
      },
    }),
    [
      { name: '@scope/pkg', version: '1.0.0' },
      { name: 'transitive', version: '2.0.0' },
    ],
  );
});
test('seven-day boundary passes; new, future and undated versions block', () => {
  const entry = { name: 'pkg', version: '1' };
  const now = Date.parse('2026-11-20T00:00:00Z');
  assert.equal(checkDate(entry, { 1: '2026-11-13T00:00:00Z' }, now).status, 'ok');
  for (const date of ['2026-11-13T00:00:01Z', '2026-11-21T00:00:00Z'])
    assert.equal(checkDate(entry, { 1: date }, now).status, 'too-new');
  for (const times of [undefined, {}, { 1: 'invalid' }])
    assert.equal(checkDate(entry, times, now).status, 'unknown');
});
test('unrecognized registry keys fail closed', () => {
  assert.throws(
    () => registryEntries({ packages: { invalid: { resolution: { integrity: 'x' } } } }),
    /Cannot identify/,
  );
});
