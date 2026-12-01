import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { fakeLauncher, TEST_APPS } from '../testing.ts';
import { APPS } from './catalog.ts';
import { createManager, MAX_LOG_LINES } from './manager.ts';

function setup({
  has = (): boolean => true,
  portBusy = (): Promise<boolean> => Promise.resolve(false),
  hold = undefined as Promise<void> | undefined,
} = {}) {
  const nx = fakeLauncher({ hold });
  const manager = createManager(TEST_APPS, { launch: nx.launch, has, portBusy });
  const state = (id: string) => manager.getSnapshot().apps[id];
  return { ...nx, manager, state, notice: () => manager.getSnapshot().notice };
}

/** A stop that finishes when the test says so. */
function gate() {
  let release!: () => void;
  const hold = new Promise<void>((resolve) => (release = resolve));
  return { hold, release };
}

describe('running', () => {
  it('is starting until the app prints its URL', async () => {
    const { manager, task, state } = setup();
    await manager.start('a');
    expect(state('a')?.run).toBe('starting');
    task('a:dev').line('Local: http://localhost:3000/');
    expect(state('a')).toMatchObject({ run: 'running', url: 'http://localhost:3000/' });
  });

  it('waits for the ready line when the app has one', async () => {
    const { manager, task, state } = setup();
    await manager.start('d');
    task('d:dev').line('http://localhost:3001');
    expect(state('d')?.run).toBe('starting');
    task('d:dev').line('Opened browser');
    expect(state('d')?.run).toBe('running');
  });

  it('starts once on a double click', async () => {
    const { manager, targets } = setup();
    await Promise.all([manager.start('a'), manager.start('a')]);
    expect(targets()).toEqual(['a:dev']);
  });

  it('names the app holding a port', async () => {
    const { manager, targets, notice } = setup();
    await manager.start('a');
    await manager.start('b');
    expect(targets()).toEqual(['a:dev']);
    expect(notice()).toEqual({ kind: 'portBusy', port: 3000, owner: 'Alpha' });
  });

  it('names an app that moved onto the port by itself', async () => {
    let busy = false;
    const { manager, task, notice } = setup({ portBusy: () => Promise.resolve(busy) });
    await manager.start('d');
    task('d:dev').line('http://localhost:3000');
    busy = true;
    await manager.start('a');
    expect(notice()).toEqual({ kind: 'portBusy', port: 3000, owner: 'Delta' });
  });

  it('refuses a port held by another process', async () => {
    const { manager, targets, state, notice } = setup({ portBusy: () => Promise.resolve(true) });
    await manager.start('a');
    expect(targets()).toEqual([]);
    expect(state('a')?.run).toBe('idle');
    expect(notice()).toMatchObject({ kind: 'portBusy', owner: undefined });
  });

  it('does not launch when stopped during the port check', async () => {
    const { manager, targets, state } = setup();
    const starting = manager.start('a');
    await manager.stop('a');
    await starting;
    expect(targets()).toEqual([]);
    expect(state('a')?.run).toBe('idle');
  });

  it('does not launch when quit during the port check', async () => {
    const { manager, targets } = setup();
    const starting = manager.start('a');
    await manager.shutdown();
    await starting;
    expect(targets()).toEqual([]);
  });

  it('reports a crash as failed and a stop as stopped', async () => {
    const { manager, task, state } = setup();
    await manager.start('a');
    task('a:dev').exit(1);
    expect(state('a')?.run).toBe('failed');
    await manager.start('a');
    await manager.stop('a');
    expect(state('a')?.run).toBe('idle');
  });

  it('restarts', async () => {
    const { manager, targets } = setup();
    await manager.start('a');
    await manager.restart('a');
    expect(targets()).toEqual(['a:dev', 'a:dev']);
  });

  it('checks a missing toolchain again on every attempt', async () => {
    let installed = false;
    const { manager, targets, state, notice } = setup({ has: () => installed });
    await manager.start('c');
    expect(notice()).toEqual({ kind: 'missing', app: 'Charlie', need: 'cargo' });
    installed = true;
    await manager.start('c');
    expect(targets()).toEqual(['c:dev']);
    expect(state('c')?.runMissing).toBeUndefined();
  });

  it.each([
    'execution error: Not authorized to send Apple events to System Events. (-1743)',
    // What Expo prints instead, without the reason.
    'Error: osascript -e tell app "System Events" to count processes whose name is "Simulator" or name is "DeviceHub" exited with non-zero code: 1',
  ])('explains a refused macOS Automation permission: %s', async (line) => {
    const { manager, task, notice } = setup();
    await manager.start('a');
    task('a:dev').line(line);
    expect(notice()).toEqual({ kind: 'automation' });
  });

  it('caps the log', async () => {
    const { manager, task, state } = setup();
    await manager.start('a');
    for (let i = 0; i < MAX_LOG_LINES + 5; i++) task('a:dev').line(String(i));
    expect(state('a')?.logs.run).toHaveLength(MAX_LOG_LINES);
    expect(state('a')?.logs.run[0]).toBe('5');
  });
});

describe('building', () => {
  it('runs one build at a time', () => {
    const { manager, task, targets, state } = setup();
    manager.build('a');
    manager.build('b');
    expect(targets()).toEqual(['a:build']);
    expect(state('b')?.build).toBe('queued');
    task('a:build').exit(0);
    expect(targets()).toEqual(['a:build', 'b:build']);
    expect(state('a')?.build).toBe('built');
  });

  it('continues past a failure and summarises', () => {
    const { manager, task, notice } = setup({ has: () => false });
    manager.buildAll();
    task('a:build').exit(1);
    task('b:build').exit(0);
    task('d:build').exit(0);
    expect(notice()).toEqual({ kind: 'batchDone', built: 2, failed: 1, skipped: 1 });
  });

  it('cancels a queued build without starting it', async () => {
    const { manager, task, targets, state } = setup();
    manager.build('a');
    manager.build('b');
    await manager.cancelBuild('b');
    task('a:build').exit(0);
    expect(targets()).toEqual(['a:build']);
    expect(state('b')?.build).toBe('cancelled');
  });

  it('moves on after the current build is cancelled', async () => {
    const { manager, targets, state } = setup();
    manager.build('a');
    manager.build('b');
    await manager.cancelBuild('a');
    expect(state('a')?.build).toBe('cancelled');
    expect(targets()).toEqual(['a:build', 'b:build']);
  });

  it('keeps an exclusive app from running and building together', async () => {
    const { manager, targets, notice } = setup();
    await manager.start('c');
    manager.build('c');
    expect(targets()).toEqual(['c:dev']);
    expect(notice()).toEqual({ kind: 'busy', app: 'Charlie' });
  });

  it('stop all starts nothing from the queue', async () => {
    const { manager, task, targets } = setup();
    await manager.start('a');
    manager.buildAll();
    await manager.stopAll();
    expect(task('a:dev').stopped).toBe(true);
    expect(task('a:build').stopped).toBe(true);
    expect(targets()).toEqual(['a:dev', 'a:build']);
  });
});

describe('late events', () => {
  it('a stop stays stopped when the exit arrives afterwards', async () => {
    const { manager, state } = setup();
    await manager.start('a');
    await manager.stop('a');
    await sleep(10);
    expect(state('a')?.run).toBe('idle');
  });

  it('the old exit does not fail or lose a restarted app', async () => {
    const { manager, task, state } = setup();
    await manager.start('a');
    await manager.restart('a');
    await sleep(10);
    expect(state('a')?.run).toBe('starting');
    await manager.stop('a');
    expect(task('a:dev').stopped).toBe(true);
  });

  it('run, stop, run during one port check launches once', async () => {
    const { manager, targets } = setup({ portBusy: () => sleep(5, false) });
    const first = manager.start('a');
    await manager.stop('a');
    await Promise.all([first, manager.start('a')]);
    expect(targets()).toEqual(['a:dev']);
  });

  it('stop all wins over a restart in progress', async () => {
    const { manager, targets } = setup();
    await manager.start('a');
    await Promise.all([manager.restart('a'), manager.stopAll()]);
    expect(targets()).toEqual(['a:dev']);
  });

  it('quit waits for a stop already in progress', async () => {
    const { hold, release } = gate();
    const { manager } = setup({ hold });
    await manager.start('a');
    const stopping = manager.stop('a');
    let done = false;
    const quitting = manager.shutdown().then(() => (done = true));
    await sleep(5);
    expect(done).toBe(false);
    release();
    await Promise.all([stopping, quitting]);
  });

  it('the queue waits until a cancelled build is gone', async () => {
    const { hold, release } = gate();
    const { manager, task, targets } = setup({ hold });
    manager.build('a');
    manager.build('b');
    const cancelling = manager.cancelBuild('a');
    task('a:build').exit(130);
    expect(targets()).toEqual(['a:build']);
    release();
    await cancelling;
    expect(targets()).toEqual(['a:build', 'b:build']);
  });

  it('batches log updates', async () => {
    const { manager, task } = setup();
    await manager.start('b');
    let renders = 0;
    manager.subscribe(() => (renders += 1));
    for (let i = 0; i < 100; i++) task('b:dev').line(String(i));
    await sleep(60);
    expect(renders).toBeLessThan(5);
  });
});

it.each(['next', 'extension'])('%s cannot build over its own dev output', (id) => {
  expect(APPS.find((app) => app.id === id)?.exclusive).toBe(true);
});

it.each(['ios', 'android'])('%s is up only once Expo has opened the app', (id) => {
  const ready = APPS.find((app) => app.id === id)?.ready;
  expect(ready?.test('› Opening on iPhone 18 Pro (dev.universalds.mobile)')).toBe(false);
  expect(ready?.test('› Opening exp+universal-ds://expo-development-client on Pixel')).toBe(false);
  expect(ready?.test('Waiting on http://localhost:8081')).toBe(false);
  expect(ready?.test('› Logs for your project will appear below.')).toBe(true);
});
