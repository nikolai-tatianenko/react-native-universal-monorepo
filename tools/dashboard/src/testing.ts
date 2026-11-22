import { setImmediate } from 'node:timers/promises';
import type { AppSpec } from './core/catalog.ts';
import type { Launch } from './core/process.ts';

export const TEST_APPS: readonly AppSpec[] = [
  { id: 'a', name: 'Alpha', group: 'web', run: 'a:dev', build: 'a:build', port: 3000, web: true },
  { id: 'b', name: 'Bravo', group: 'web', run: 'b:dev', build: 'b:build', port: 3000 },
  {
    id: 'c',
    name: 'Charlie',
    group: 'desktop',
    run: 'c:dev',
    build: 'c:build',
    runNeeds: 'cargo',
    buildNeeds: 'cargo',
    exclusive: true,
  },
  { id: 'd', name: 'Delta', group: 'extension', run: 'd:dev', build: 'd:build', ready: /Opened/ },
];

/** Stands in for Nx: records launches and lets a test drive their output and exit. */
export function fakeLauncher({ hold }: { hold?: Promise<void> | undefined } = {}) {
  const tasks: {
    target: string;
    stopped: boolean;
    line: (text: string) => void;
    exit: (code: number | null) => void;
  }[] = [];
  const launch: Launch = (target, line, exit) => {
    const task = { target, stopped: false, line, exit };
    tasks.push(task);
    return {
      async stop() {
        task.stopped = true;
        if (hold) await hold;
        else await setImmediate();
        // Like the real one: the tree is gone before the exit is reported.
        setTimeout(() => exit(130), 1);
      },
      kill() {
        task.stopped = true;
      },
    };
  };
  const task = (target: string) => {
    const found = tasks.findLast((candidate) => candidate.target === target);
    if (!found) throw new Error(`${target} was not launched`);
    return found;
  };
  return { launch, task, targets: () => tasks.map((entry) => entry.target) };
}

/** Lets promises and I/O callbacks run. */
export const settle = async () => {
  for (let i = 0; i < 5; i++) await setImmediate();
};
