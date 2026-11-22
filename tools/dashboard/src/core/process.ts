import { execFile, spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createLineSplitter } from './output.ts';

const exec = promisify(execFile);

export interface TaskHandle {
  /** Resolves when the task and everything it started have exited. */
  stop(): Promise<void>;
  /** Synchronous last resort for when the dashboard itself is exiting. */
  kill(): void;
}

export type Launch = (
  target: string,
  onLine: (line: string) => void,
  onExit: (code: number | null) => void,
) => TaskHandle;

interface Entry {
  pid: number;
  parent: number;
  /** Start time, to tell a process from a later one that reused its pid. */
  started: string;
  command: string;
}

const PS_ARGS = ['-axww', '-o', 'pid=,ppid=,lstart=,command='];
// LC_ALL fixes the five-word format of lstart.
const PS_OPTIONS = { maxBuffer: 16 * 1024 ** 2, env: { ...process.env, LC_ALL: 'C' } };

function parseProcesses(output: string): Entry[] {
  return output.split('\n').flatMap((line) => {
    const [, pid, parent, started, command] =
      /^\s*(\d+)\s+(\d+)\s+((?:\S+\s+){4}\S+)\s+(.*)$/.exec(line) ?? [];
    return pid && parent && started && command !== undefined
      ? [{ pid: Number(pid), parent: Number(parent), started, command }]
      : [];
  });
}

/** Undefined when `ps` fails: unknown is not the same as "nothing is running". */
async function processes(): Promise<Entry[] | undefined> {
  try {
    const { stdout } = await exec('ps', PS_ARGS, PS_OPTIONS);
    return parseProcesses(stdout);
  } catch {
    return undefined;
  }
}

/** The process `root` and all of its descendants. */
export function processTree<T extends { pid: number; parent: number }>(
  all: readonly T[],
  root: number,
): T[] {
  const ids = new Set([root]);
  for (let size = 0; size !== ids.size;) {
    size = ids.size;
    for (const entry of all) if (ids.has(entry.parent)) ids.add(entry.pid);
  }
  return all.filter((entry) => ids.has(entry.pid));
}

// Started by a task, but meant to outlive it and shared with the rest of the machine.
const SHARED =
  /qemu-system-|\/emulator\/emulator(?:\s|$)|GradleDaemon|nx\/dist\/src\/daemon\/server\/start\.js|adb .*fork-server/;

/** The part of a process tree that is ours to stop. */
export function ownedTree<T extends { pid: number; parent: number; command: string }>(
  all: readonly T[],
  root: number,
): T[] {
  const own = all.filter((entry) => entry.pid === root || !SHARED.test(entry.command));
  return processTree(own, root);
}

/** Signals a pid, or a process group when negative. False when it is already gone. */
function signal(pid: number, name: NodeJS.Signals | 0): boolean {
  try {
    process.kill(pid, name);
    return true;
  } catch {
    return false;
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Starts a command in its own process group. Stopping it also reaches
 * descendants that moved to another group (Cargo, Gradle, Electron helpers).
 */
export function launchProcess(
  command: string,
  args: readonly string[],
  options: { cwd: string; env: NodeJS.ProcessEnv; graceMs?: number },
  onLine: (line: string) => void,
  onExit: (code: number | null) => void,
): TaskHandle {
  const { cwd, env, graceMs = 5000 } = options;
  const child = spawn(command, args, {
    cwd,
    env,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const out = createLineSplitter(onLine);
  const err = createLineSplitter(onLine);
  child.stdout.setEncoding('utf8').on('data', (text: string) => out.push(text));
  child.stderr.setEncoding('utf8').on('data', (text: string) => err.push(text));

  let finished = false;
  const finish = (code: number | null) => {
    if (finished) return;
    finished = true;
    out.end();
    err.end();
    onExit(code);
  };
  const { pid } = child;
  let exited = false;
  // Once empty, the group id may be reused, so it is never signalled again.
  let groupGone = !pid;
  const signalGroup = (name: NodeJS.Signals | 0) => {
    if (!groupGone && pid) groupGone = !signal(-pid, name);
    return !groupGone;
  };

  child.once('error', (error) => {
    onLine(error.message);
    finish(1);
  });
  child.once('exit', (code) => {
    exited = true;
    // The leader is gone; nothing in its group should outlive it.
    signalGroup('SIGTERM');
    // Give the pipes a moment to deliver the last lines.
    setTimeout(() => finish(code), 100);
  });

  let stopping: Promise<void> | undefined;
  let tree: Entry[] = [];
  const stop = async () => {
    if (!pid) return;
    // Taken before signalling: orphans can no longer be traced to their parent.
    // After an exit the pid is no longer ours to look up.
    if (!exited) {
      const all = (await processes()) ?? [];
      tree = ownedTree(all, pid);
      // Nx passes a stop on to every descendant, detached or not. Killing the
      // parent of a shared process first moves that process out of Nx's reach.
      const owned = new Set(tree.map((entry) => entry.pid));
      const parents = all
        .filter((entry) => !owned.has(entry.pid) && owned.has(entry.parent) && entry.parent !== pid)
        .filter((entry) => SHARED.test(entry.command))
        .map((entry) => entry.parent);
      for (const parent of parents) signal(parent, 'SIGKILL');
      if (parents.length > 0) await sleep(200);
    }
    const remaining = async () => {
      const all = await processes();
      if (!all) return tree;
      const now = new Map(all.map((entry) => [entry.pid, entry.started]));
      return tree.filter((entry) => now.get(entry.pid) === entry.started);
    };
    signalGroup('SIGINT');
    for (const next of ['SIGTERM', 'SIGKILL'] as const) {
      const deadline = Date.now() + graceMs;
      let left = await remaining();
      while (Date.now() < deadline && (left.length > 0 || signalGroup(0))) {
        await sleep(200);
        left = await remaining();
      }
      if (left.length === 0 && !signalGroup(0)) return;
      signalGroup(next);
      for (const entry of left) signal(entry.pid, next);
    }
  };

  const kill = () => {
    if (!pid) return;
    const ps = spawnSync('ps', PS_ARGS, { ...PS_OPTIONS, encoding: 'utf8' });
    if (ps.status === 0) {
      const all = parseProcesses(ps.stdout);
      // What stop() saw may have been orphaned since; match it by start time.
      const known = new Set(tree.map((entry) => `${String(entry.pid)} ${entry.started}`));
      const doomed = [
        ...(exited ? [] : ownedTree(all, pid)),
        ...all.filter((entry) => known.has(`${String(entry.pid)} ${entry.started}`)),
      ];
      for (const entry of doomed) signal(entry.pid, 'SIGKILL');
    }
    signalGroup('SIGKILL');
  };

  return { stop: () => (stopping ??= stop()), kill };
}

/** Launches Nx targets of the workspace at `root`. */
export function createNxLauncher(root: string, env: NodeJS.ProcessEnv): Launch {
  const nx = join(root, 'node_modules/nx/dist/bin/nx.js');
  return (target, onLine, onExit) =>
    launchProcess(
      process.execPath,
      // An explicit style: Nx prints only a summary when it detects an AI agent.
      [nx, 'run', target, '--outputStyle=stream-without-prefixes'],
      { cwd: root, env },
      onLine,
      onExit,
    );
}
