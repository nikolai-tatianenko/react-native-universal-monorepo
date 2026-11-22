import type { AppSpec, Requirement } from './catalog.ts';
import { findLocalUrl } from './output.ts';
import type { Launch, TaskHandle } from './process.ts';

export type RunStatus = 'idle' | 'starting' | 'running' | 'stopping' | 'failed';
export type BuildStatus = 'idle' | 'queued' | 'building' | 'built' | 'failed' | 'cancelled';
export type Channel = 'run' | 'build';

export interface AppState {
  run: RunStatus;
  build: BuildStatus;
  url?: string | undefined;
  runSince?: number | undefined;
  buildSince?: number | undefined;
  buildMs?: number | undefined;
  runMissing?: Requirement | undefined;
  buildMissing?: Requirement | undefined;
  logs: Readonly<Record<Channel, readonly string[]>>;
}

export type Notice =
  | { kind: 'portBusy'; port: number; owner?: string | undefined }
  | { kind: 'missing'; app: string; need: Requirement }
  | { kind: 'automation' }
  | { kind: 'busy'; app: string }
  | { kind: 'batchDone'; built: number; failed: number; skipped: number };

export interface Snapshot {
  apps: Readonly<Record<string, AppState>>;
  notice?: Notice | undefined;
}

interface Dependencies {
  launch: Launch;
  has: (need: Requirement) => boolean;
  portBusy: (port: number) => Promise<boolean>;
  now?: () => number;
}

interface BuildJob {
  app: AppSpec;
  handle: TaskHandle;
  cancelled: boolean;
  finish: (code: number | null) => void;
}

export const MAX_LOG_LINES = 2000;
const LOG_FRAME_MS = 33;
// Expo needs System Events to bring the iOS simulator forward.
const AUTOMATION_DENIED =
  /Not authorized to send Apple events|osascript .*System Events.*exit(?:ed)? with non-zero/;
const RUN_ACTIVE: readonly RunStatus[] = ['starting', 'running', 'stopping'];

export const isRunActive = (state: AppState) => RUN_ACTIVE.includes(state.run);
export const isBuildActive = (state: AppState) =>
  state.build === 'queued' || state.build === 'building';

export type Manager = ReturnType<typeof createManager>;

/** All business logic of the dashboard: state, rules and task lifecycle. No UI. */
export function createManager(
  apps: readonly AppSpec[],
  { launch, has, portBusy, now = Date.now }: Dependencies,
) {
  const missing = (need?: Requirement) => (need && !has(need) ? need : undefined);
  let snapshot: Snapshot = {
    apps: Object.fromEntries(
      apps.map((app): [string, AppState] => [
        app.id,
        {
          run: 'idle',
          build: 'idle',
          runMissing: missing(app.runNeeds),
          buildMissing: missing(app.buildNeeds),
          logs: { run: [], build: [] },
        },
      ]),
    ),
  };
  const listeners = new Set<() => void>();
  const runs = new Map<string, TaskHandle>();
  // Each start and stop makes a new intent; older async work checks it and steps aside.
  const intents = new Map<string, symbol>();
  const queue: AppSpec[] = [];
  let building: BuildJob | undefined;
  let batch: { left: Set<string>; built: number; failed: number; skipped: number } | undefined;
  let closed = false;
  const isClosed = () => closed;
  let shuttingDown: Promise<void> | undefined;

  let frame: NodeJS.Timeout | undefined;
  const emit = () => {
    clearTimeout(frame);
    frame = undefined;
    for (const listener of listeners) listener();
  };
  const get = (id: string): AppState => {
    const state = snapshot.apps[id];
    if (!state) throw new Error(`Unknown app: ${id}`);
    return state;
  };
  const spec = (id: string): AppSpec => {
    const app = apps.find((candidate) => candidate.id === id);
    if (!app) throw new Error(`Unknown app: ${id}`);
    return app;
  };
  const update = (id: string, patch: Partial<AppState>) => {
    snapshot = { ...snapshot, apps: { ...snapshot.apps, [id]: { ...get(id), ...patch } } };
    emit();
  };
  const notify = (notice?: Notice) => {
    snapshot = { ...snapshot, notice };
    emit();
  };
  const append = (id: string, channel: Channel, line: string) => {
    const state = get(id);
    const logs = { ...state.logs, [channel]: [...state.logs[channel], line].slice(-MAX_LOG_LINES) };
    snapshot = { ...snapshot, apps: { ...snapshot.apps, [id]: { ...state, logs } } };
    // Output can arrive thousands of lines a second; the screen needs about 30 frames.
    frame ??= setTimeout(emit, LOG_FRAME_MS);
  };
  const newIntent = (id: string) => {
    const intent = Symbol(id);
    intents.set(id, intent);
    return () => intents.get(id) === intent;
  };
  const clearLog = (id: string, channel: Channel) =>
    update(id, { logs: { ...get(id).logs, [channel]: [] } });

  async function start(id: string) {
    const app = spec(id);
    if (closed || isRunActive(get(id))) return;
    const need = missing(app.runNeeds);
    update(id, { runMissing: need });
    if (need) {
      notify({ kind: 'missing', app: app.name, need });
      return;
    }
    if (app.exclusive && isBuildActive(get(id))) {
      notify({ kind: 'busy', app: app.name });
      return;
    }

    const { port } = app;
    if (port) {
      const owner = apps.find((a) => a.id !== id && a.port === port && isRunActive(get(a.id)));
      if (owner) {
        notify({ kind: 'portBusy', port, owner: owner.name });
        return;
      }
    }
    // Claimed before the await, so a double click cannot start it twice.
    const current = newIntent(id);
    const previous = get(id).run;
    update(id, { run: 'starting', runSince: now(), url: undefined });
    const busy = port ? await portBusy(port) : false;
    // Stopped, restarted or quit while the port was being checked.
    if (isClosed() || !current()) return;
    if (port && busy) {
      update(id, { run: previous, runSince: undefined });
      // An app without a fixed port can land here too (WXT takes 3000).
      const owner = apps.find((a) => get(a.id).url?.includes(`:${String(port)}`));
      notify({ kind: 'portBusy', port, owner: owner?.name });
      return;
    }
    notify();
    clearLog(id, 'run');
    const handle = launch(
      app.run,
      (line) => {
        if (runs.get(id) !== handle) return;
        append(id, 'run', line);
        if (!current()) return;
        if (AUTOMATION_DENIED.test(line)) notify({ kind: 'automation' });
        const state = get(id);
        const url = state.url ?? findLocalUrl(line);
        const up = app.ready ? app.ready.test(line) : Boolean(url);
        if (url !== state.url || (up && state.run === 'starting')) {
          update(id, { url, run: up && state.run === 'starting' ? 'running' : state.run });
        }
      },
      (code) => {
        // A stop or a newer start owns the state by now.
        if (!current() || runs.get(id) !== handle) return;
        runs.delete(id);
        update(id, { run: code === 0 ? 'idle' : 'failed', url: undefined, runSince: undefined });
      },
    );
    runs.set(id, handle);
  }

  async function stop(id: string) {
    newIntent(id);
    const state = get(id);
    if (!isRunActive(state)) return;
    const handle = runs.get(id);
    if (handle) {
      if (state.run !== 'stopping') update(id, { run: 'stopping' });
      await handle.stop();
      if (runs.get(id) !== handle) return;
      runs.delete(id);
    }
    update(id, { run: 'idle', url: undefined, runSince: undefined });
  }

  async function restart(id: string) {
    const stopped = stop(id);
    const intent = intents.get(id);
    await stopped;
    // A stop during the restart wins.
    if (intents.get(id) === intent) await start(id);
  }

  function settle(id: string, result: 'built' | 'failed' | 'skipped') {
    if (!batch?.left.delete(id)) return;
    batch[result] += 1;
    if (batch.left.size > 0) return;
    const { built, failed, skipped } = batch;
    batch = undefined;
    notify({ kind: 'batchDone', built, failed, skipped });
  }

  // Builds share Nx outputs, Gradle, Xcode and Cargo, so they run one at a time.
  function pump() {
    if (closed || building) return;
    const app = queue.shift();
    if (!app) return;
    const started = now();
    update(app.id, { build: 'building', buildSince: started, buildMs: undefined });
    clearLog(app.id, 'build');
    const job = { app, cancelled: false } as BuildJob;
    building = job;
    job.finish = (code) => {
      if (building !== job) return;
      const ok = code === 0 && !job.cancelled;
      update(app.id, {
        build: job.cancelled ? 'cancelled' : ok ? 'built' : 'failed',
        buildSince: undefined,
        buildMs: now() - started,
      });
      building = undefined;
      settle(app.id, job.cancelled ? 'skipped' : ok ? 'built' : 'failed');
      pump();
    };
    job.handle = launch(
      app.build,
      (line) => {
        if (building === job) append(app.id, 'build', line);
      },
      (code) => {
        // A cancelled build finishes when its whole tree is gone.
        if (!job.cancelled) job.finish(code);
      },
    );
  }

  function enqueue(app: AppSpec): Notice | undefined {
    const state = get(app.id);
    if (isBuildActive(state)) return undefined;
    const need = missing(app.buildNeeds);
    update(app.id, { buildMissing: need });
    if (need) return { kind: 'missing', app: app.name, need };
    if (app.exclusive && isRunActive(state)) return { kind: 'busy', app: app.name };
    update(app.id, { build: 'queued' });
    queue.push(app);
    return undefined;
  }

  function build(id: string) {
    if (closed) return;
    notify(enqueue(spec(id)));
    pump();
  }

  function buildAll() {
    if (closed || batch) return;
    notify();
    const left = new Set<string>();
    let skipped = 0;
    for (const app of apps) {
      if (enqueue(app)) skipped += 1;
      else left.add(app.id);
    }
    if (left.size === 0) {
      notify({ kind: 'batchDone', built: 0, failed: 0, skipped });
      return;
    }
    batch = { left, built: 0, failed: 0, skipped };
    pump();
  }

  async function cancelBuild(id: string) {
    const index = queue.findIndex((app) => app.id === id);
    if (index >= 0) {
      queue.splice(index, 1);
      update(id, { build: 'cancelled' });
      settle(id, 'skipped');
    } else if (building?.app.id === id) {
      const job = building;
      job.cancelled = true;
      await job.handle.stop();
      job.finish(null);
    }
  }

  async function stopAll() {
    // The queue empties first, or cancelling one build would start the next.
    for (const app of [...queue]) await cancelBuild(app.id);
    await Promise.all([
      ...(building ? [cancelBuild(building.app.id)] : []),
      ...apps.map((app) => stop(app.id)),
    ]);
  }

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    start,
    stop,
    restart,
    build,
    buildAll,
    cancelBuild,
    stopAll,
    dismiss: () => {
      notify();
    },
    shutdown() {
      closed = true;
      return (shuttingDown ??= stopAll());
    },
    killNow() {
      closed = true;
      for (const handle of runs.values()) handle.kill();
      building?.handle.kill();
    },
  };
}
