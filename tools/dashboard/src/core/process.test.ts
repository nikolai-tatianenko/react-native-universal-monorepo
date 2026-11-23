import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { launchProcess, ownedTree, processTree } from './process.ts';
import { childEnvironment } from './environment.ts';

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const options = { cwd: process.cwd(), env: childEnvironment(process.env), graceMs: 1000 };
const handles: ReturnType<typeof launchProcess>[] = [];
afterEach(async () => {
  for (const handle of handles.splice(0)) await handle.stop();
});

describe('processes', () => {
  it('finds descendants in any order', () => {
    const all = [
      { pid: 4, parent: 3 },
      { pid: 3, parent: 2 },
      { pid: 2, parent: 1 },
      { pid: 9, parent: 1 },
    ];
    expect(processTree(all, 2).map((entry) => entry.pid)).toEqual([4, 3, 2]);
  });

  it('stops a descendant that left the group and ignores Ctrl+C', { timeout: 30_000 }, async () => {
    const stubborn = "process.on('SIGINT',()=>{});console.log(process.pid);setInterval(()=>{},1e3)";
    const parent = `require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(stubborn)}],{detached:true,stdio:'inherit'});setInterval(()=>{},1e3)`;
    const lines: string[] = [];
    const handle = launchProcess(
      process.execPath,
      ['-e', parent],
      options,
      (line) => lines.push(line),
      () => undefined,
    );
    handles.push(handle);
    await vi.waitFor(() => expect(lines).toHaveLength(1), { timeout: 15_000 });
    const pid = Number(lines[0]);
    expect(alive(pid)).toBe(true);
    await handle.stop();
    await vi.waitFor(() => expect(alive(pid)).toBe(false), { timeout: 5000 });
  });

  it.each([
    '/sdk/emulator/qemu/darwin-aarch64/qemu-system-aarch64 -avd Pixel',
    '/sdk/emulator/emulator @Pixel',
    'java -cp gradle.jar org.gradle.launcher.daemon.bootstrap.GradleDaemon 9.0',
    'node /repo/node_modules/nx/dist/src/daemon/server/start.js',
    'adb -L tcp:5037 fork-server server --reply-fd 4',
  ])('leaves shared processes alone: %s', (command) => {
    const all = [
      { pid: 2, parent: 1, command: 'node nx run' },
      { pid: 3, parent: 2, command },
      { pid: 4, parent: 3, command: 'helper' },
      { pid: 5, parent: 2, command: 'vite' },
    ];
    expect(ownedTree(all, 2).map((entry) => entry.pid)).toEqual([2, 5]);
  });

  it('kill reaches a descendant outside the group', { timeout: 30_000 }, async () => {
    const child = 'console.log(process.pid);setInterval(()=>{},1e3)';
    const parent = `require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(child)}],{detached:true,stdio:'inherit'});setInterval(()=>{},1e3)`;
    const lines: string[] = [];
    const handle = launchProcess(
      process.execPath,
      ['-e', parent],
      options,
      (line) => lines.push(line),
      () => undefined,
    );
    handles.push(handle);
    await vi.waitFor(() => expect(lines).toHaveLength(1), { timeout: 15_000 });
    const pid = Number(lines[0]);
    handle.kill();
    try {
      await vi.waitFor(() => expect(alive(pid)).toBe(false), { timeout: 3000 });
    } finally {
      if (alive(pid)) process.kill(pid, 'SIGKILL');
    }
  });

  // Nx, on Ctrl+C, kills everything below it by parent pid, detached or not.
  it('a shared process survives a parent that kills its tree', { timeout: 30_000 }, async () => {
    const shared = 'setInterval(()=>{},1e3)';
    const middle = `const c=require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(shared)},'Gradle'+'Daemon'],{detached:true,stdio:'ignore'});c.unref();console.log(c.pid);setInterval(()=>{},1e3)`;
    const leader = `
      const { spawn, execFileSync } = require('node:child_process');
      const child = spawn(process.execPath, ['-e', ${JSON.stringify(middle)}], { detached: true, stdio: 'inherit' });
      process.on('SIGINT', () => {
        const all = execFileSync('ps', ['-axo', 'pid=,ppid='], { encoding: 'utf8' }).trim().split('\\n').map((l) => l.trim().split(/\\s+/).map(Number));
        const tree = new Set([child.pid]);
        for (let n = 0; n !== tree.size; ) { n = tree.size; for (const [p, pp] of all) if (tree.has(pp)) tree.add(p); }
        for (const p of tree) try { process.kill(p, 'SIGKILL'); } catch {}
        process.exit(130);
      });
      setInterval(() => {}, 1000);`;
    const lines: string[] = [];
    const handle = launchProcess(
      process.execPath,
      ['-e', leader],
      options,
      (line) => lines.push(line),
      () => undefined,
    );
    handles.push(handle);
    try {
      await vi.waitFor(() => expect(lines).toHaveLength(1), { timeout: 15_000 });
      const pid = Number(lines[0]);
      await handle.stop();
      await sleep(300);
      expect(alive(pid)).toBe(true);
    } finally {
      const pid = Number(lines.find((line) => /^\d+$/.test(line)));
      if (Number.isInteger(pid) && pid > 0 && alive(pid)) process.kill(pid, 'SIGKILL');
    }
  });

  it('reports a command that cannot start', async () => {
    const exit = vi.fn();
    launchProcess('no-such-command', [], options, () => undefined, exit);
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));
  });
});
