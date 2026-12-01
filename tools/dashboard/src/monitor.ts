import { execFile } from 'node:child_process';
import { readdir, readFile, readlink, realpath } from 'node:fs/promises';
import { createConnection } from 'node:net';
import { join, relative, isAbsolute, sep, basename } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
// Defaults from app configs. Occupancy is deliberately independent of process ownership.
const ports: Record<string, number> = {
  'web-vite': 5173,
  'web-next': 3000,
  'web-rsbuild': 8080,
  storybook: 6006,
  mobile: 8081,
  'desktop-tauri': 1420,
};
export interface Project {
  id: string;
  directory: string;
  target: string;
  port?: number;
}
export interface ProcessInfo {
  pid: number;
  command: string;
  cwd: string;
}
export interface Row extends Project {
  status: 'running' | 'idle' | 'unknown';
  pids: number[];
  portOpen: boolean;
}
export interface Snapshot {
  rows: Row[];
  warnings: string[];
}

/** Folders under `dir` that hold a package.json; a folder without one is a group (apps/web, …). */
async function appDirectories(dir: string, depth = 2): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === 'node_modules') continue;
    const directory = await realpath(join(dir, entry.name));
    const hasManifest = await readFile(join(directory, 'package.json'), 'utf8').then(
      () => true,
      () => false,
    );
    if (hasManifest) found.push(directory);
    else if (depth > 1) found.push(...(await appDirectories(directory, depth - 1)));
  }
  return found;
}

export async function discover(root: string): Promise<Project[]> {
  const projects: Project[] = [];
  for (const directory of await appDirectories(join(root, 'apps'))) {
    const manifest = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8')) as {
      nx?: { name?: string };
      scripts?: Record<string, string>;
    };
    const target = ['app:dev', 'dev', 'start'].find((name) => manifest.scripts?.[name]);
    if (!target) continue;
    const id = manifest.nx?.name ?? basename(directory);
    projects.push({ id, directory, target, port: ports[id] });
  }
  return projects.sort((a, b) => a.id.localeCompare(b.id));
}

export function parseProcesses(output: string): { pid: number; command: string }[] {
  return output.split('\n').flatMap((line) => {
    const match = /^\s*(\d+)\s+(.+)$/.exec(line);
    return match ? [{ pid: Number(match[1]), command: match[2] ?? '' }] : [];
  });
}

export function parseCwds(output: string): Map<number, string> {
  const result = new Map<number, string>();
  let pid = 0;
  for (const line of output.split('\n')) {
    if (line.startsWith('p')) pid = Number(line.slice(1));
    if (line.startsWith('n') && pid > 0) result.set(pid, line.slice(1));
  }
  return result;
}

function inside(parent: string, child: string): boolean {
  const path = relative(parent, child);
  return path === '' || (!isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`));
}

export function runtimeCommand(command: string): boolean {
  const executable = basename(command.trim().split(/\s+/)[0] ?? '').toLowerCase();
  if (
    !/^(node(?:js)?|electron|universalds|tauri|next-server|vite|expo|storybook|wxt)(?:$|[-.])/.test(
      executable,
    )
  )
    return false;
  if (/\b(build|export|test|vitest|playwright|lint|typecheck|tsc)\b/.test(command)) return false;
  return /\b(vite|next|next-server|rsbuild|expo|storybook|wxt|electron|tauri|universalds)\b/i.test(
    command,
  );
}

export function belongs(project: Project, process: ProcessInfo): boolean {
  if (!inside(project.directory, process.cwd)) return false;
  return runtimeCommand(process.command);
}

export async function processes(): Promise<{ items: ProcessInfo[]; warning?: string }> {
  if (process.platform === 'win32')
    return {
      items: [],
      warning: 'Process inspection is unavailable on Windows; ports are still probed.',
    };
  try {
    const { stdout } = await exec('ps', ['-axo', 'pid=,args='], {
      timeout: 2500,
      maxBuffer: 4 * 1024 * 1024,
    });
    const candidates = parseProcesses(stdout).filter(({ command }) => runtimeCommand(command));
    if (candidates.length === 0) return { items: [] };
    let cwds: Map<number, string>;
    if (process.platform === 'linux') {
      const pairs = await Promise.all(
        candidates.map(async ({ pid }) => {
          try {
            return [pid, await readlink(`/proc/${pid}/cwd`)] as const;
          } catch {
            return [pid, ''] as const;
          }
        }),
      );
      cwds = new Map(pairs);
      if (pairs.every(([, cwd]) => !cwd))
        throw new Error('Process working directories are inaccessible');
    } else {
      const { stdout: cwdOutput } = await exec(
        'lsof',
        ['-a', '-p', candidates.map(({ pid }) => pid).join(','), '-d', 'cwd', '-Fn'],
        { timeout: 4000, maxBuffer: 4 * 1024 * 1024 },
      ).catch((error: unknown) => {
        // lsof returns 1 if a process exited during the scan, even with valid rows.
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 1 &&
          'stdout' in error &&
          typeof error.stdout === 'string' &&
          error.stdout
        )
          return { stdout: error.stdout };
        throw error;
      });
      cwds = parseCwds(cwdOutput);
      if (cwds.size === 0) throw new Error('Process working directories are inaccessible');
    }
    return {
      items: candidates.flatMap((item) => {
        const cwd = cwds.get(item.pid);
        return cwd ? [{ ...item, cwd }] : [];
      }),
    };
  } catch (error) {
    return {
      items: [],
      warning: `Process inspection unavailable: ${error instanceof Error && 'code' in error ? String(error.code) : 'cannot inspect process working directories'}`,
    };
  }
}

export function probe(port: number, host = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createConnection({ port, host });
    const finish = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(400);
    socket.once('connect', () => {
      finish(true);
    });
    socket.once('error', () => {
      finish(false);
    });
    socket.once('timeout', () => {
      finish(false);
    });
  });
}

export async function snapshot(projects: Project[]): Promise<Snapshot> {
  const [observed, occupancy] = await Promise.all([
    processes(),
    Promise.all(
      projects.map(async ({ port }) =>
        port ? (await probe(port)) || (await probe(port, '::1')) : false,
      ),
    ),
  ]);
  return {
    warnings: observed.warning ? [observed.warning] : [],
    rows: projects.map((project, index) => {
      const pids = observed.items.filter((item) => belongs(project, item)).map(({ pid }) => pid);
      return {
        ...project,
        pids,
        status: pids.length ? 'running' : observed.warning ? 'unknown' : 'idle',
        portOpen: occupancy[index] ?? false,
      };
    }),
  };
}
