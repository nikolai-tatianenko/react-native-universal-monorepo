import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { snapshot } from './monitor.ts';

test(
  'live runtime detection distinguishes an app from an unrelated port listener',
  { timeout: 15000 },
  async () => {
    const cwd = await realpath(await mkdtemp(join(tmpdir(), 'uds-runtime-')));
    const children: ReturnType<typeof spawn>[] = [];
    try {
      for (const [title, expected] of [
        ['node vite', 'running'],
        ['node unrelated', 'idle'],
      ] as const) {
        const child = spawn(
          process.execPath,
          [
            '--input-type=module',
            '-e',
            `import {createServer} from 'node:net';process.title=${JSON.stringify(title)};const s=createServer();s.listen(0,'127.0.0.1',()=>console.log(String(s.address().port)));`,
          ],
          { cwd, stdio: ['ignore', 'pipe', 'pipe'] },
        );
        children.push(child);
        assert.ok(child.stdout);
        const [chunk] = (await Promise.race([
          once(child.stdout, 'data'),
          once(child, 'exit').then(([code]) => {
            throw new Error(`Fixture server exited before readiness (${String(code)})`);
          }),
        ])) as [Buffer];
        const port = Number(chunk.toString().trim());
        const data = await snapshot([{ id: 'fixture', directory: cwd, target: 'dev', port }]);
        assert.deepEqual(data.warnings, []);
        const row = data.rows[0];
        assert.ok(row);
        assert.equal(row.status, expected);
        assert.equal(row.portOpen, true);
        if (expected === 'running') assert.ok(row.pids.includes(child.pid ?? -1));
        child.kill();
        await once(child, 'exit');
      }
    } finally {
      for (const child of children)
        if (child.exitCode === null && child.signalCode === null) child.kill();
      await rm(cwd, { recursive: true, force: true });
    }
  },
);
