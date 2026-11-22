import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { setTimeout as sleep } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';
import { render } from 'ink';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createManager } from '../core/manager.ts';
import type { MouseInput } from '../core/mouse.ts';
import { fakeLauncher, settle, TEST_APPS } from '../testing.ts';
import Dashboard from './Dashboard.tsx';
import type { Notice } from '../core/manager.ts';
import { detectLocale, MESSAGES } from './i18n.ts';
import { clampScroll } from './LogPane.tsx';
import { THEMES, detectTheme } from './theme.ts';

let cleanup: (() => void) | undefined;
afterEach(() => cleanup?.());

async function mount({ hold }: { hold?: Promise<void> } = {}) {
  let frame = '';
  let written = '';
  const stdout = Object.assign(new EventEmitter(), {
    columns: 100,
    rows: 24,
    isTTY: true,
    write(data: string) {
      written += data;
      // In debug mode every write that has text in it is a whole frame.
      const text = stripVTControlCharacters(data);
      if (text.includes('\n')) frame = text;
      return true;
    },
  });
  const stdin = Object.assign(new PassThrough(), {
    isTTY: true,
    setRawMode: () => stdin,
    ref: () => stdin,
    unref: () => stdin,
  });
  const pointer = new EventEmitter();
  const nx = fakeLauncher({ hold });
  const manager = createManager(TEST_APPS, {
    launch: nx.launch,
    has: () => true,
    portBusy: () => Promise.resolve(false),
  });
  const openUrl = vi.fn();
  const app = render(
    <Dashboard
      apps={TEST_APPS}
      manager={manager}
      mouse={(listener) => {
        pointer.on('mouse', listener);
        return () => void pointer.off('mouse', listener);
      }}
      initialLocale="en"
      initialTheme="dark"
      openUrl={openUrl}
    />,
    {
      stdout: stdout as unknown as NodeJS.WriteStream,
      stdin: stdin as unknown as NodeJS.ReadStream,
      debug: true,
      interactive: true,
      exitOnCtrlC: false,
      patchConsole: false,
    },
  );
  cleanup = () => app.unmount();

  const see = (text: string) => vi.waitFor(() => expect(frame).toContain(text));
  await see('Alpha');
  await settle();
  return {
    ...nx,
    manager,
    pointer,
    written: () => written,
    openUrl,
    see,
    frame: () => frame,
    async key(data: string) {
      stdin.write(data);
      await settle();
    },
    async click(text: string) {
      await see(text);
      const lines = frame.split('\n');
      const y = lines.findIndex((line) => line.includes(text));
      const x = lines[y]?.indexOf(text) ?? -1;
      for (const type of ['down', 'up'] as const) {
        pointer.emit('mouse', { type, x, y } satisfies MouseInput);
      }
      await settle();
    },
  };
}

describe('Dashboard', () => {
  it('selects and runs an app by clicking', async () => {
    const ui = await mount();
    await ui.click('Bravo');
    await ui.see('b:dev');
    await ui.click('Run  ');
    await vi.waitFor(() => expect(ui.targets()).toEqual(['b:dev']));
  });

  it('opens the URL of a running app', async () => {
    const ui = await mount();
    await ui.key('r');
    await vi.waitFor(() => expect(ui.targets()).toEqual(['a:dev']));
    ui.task('a:dev').line('http://localhost:3000/');
    await ui.see('● running');
    await ui.click('Open');
    expect(ui.openUrl).toHaveBeenCalledWith('http://localhost:3000/');
  });

  it('builds everything from the header', async () => {
    const ui = await mount();
    await ui.click('Build all');
    expect(ui.targets()).toEqual(['a:build']);
    await ui.see('4 in build');
  });

  it('a dialog takes the mouse from the screen below', async () => {
    const ui = await mount();
    await ui.key('?');
    await ui.see('Mouse and keyboard');
    await ui.click('Build all');
    expect(ui.targets()).toEqual([]);
    await vi.waitFor(() => expect(ui.frame()).not.toContain('Mouse and keyboard'));
  });

  it('asks before quitting while something runs', async () => {
    const ui = await mount();
    await ui.key('r');
    await ui.see('1 running');
    await ui.key('q');
    await ui.see('Stop everything and quit?');
  });

  it('every report in one burst counts', async () => {
    const ui = await mount();
    for (let i = 0; i < 3; i++) ui.pointer.emit('mouse', { type: 'wheelDown', x: 3, y: 4 });
    await ui.see('d:dev');
  });

  it('works on a Russian keyboard layout', async () => {
    const ui = await mount();
    await ui.key('к');
    await vi.waitFor(() => expect(ui.targets()).toEqual(['a:dev']));
  });

  it.each([
    ['Ctrl+B', '\u0002'],
    ['Alt+B', '\u001bb'],
  ])('%s is not the build shortcut', async (_, key) => {
    const ui = await mount();
    await ui.key(key);
    expect(ui.targets()).toEqual([]);
  });

  it('shows errors while the mouse is released', async () => {
    const ui = await mount();
    await ui.key('r');
    await ui.see('1 running');
    await ui.key('j');
    await ui.see('b:dev');
    await ui.key('m');
    await ui.key('r');
    await ui.see('Port 3000 is taken');
  });

  it('releases the mouse before it starts shutting down', async () => {
    // The app never stops, so nothing after the shutdown can write it.
    const ui = await mount({ hold: new Promise<void>(() => undefined) });
    await ui.key('r');
    await ui.see('1 running');
    await ui.key('\u0003');
    expect(ui.written()).toContain('\u001b[?1003l');
  });

  it('scrolls the log by wheel and keys, and follows again', async () => {
    const ui = await mount();
    await ui.key('r');
    await vi.waitFor(() => expect(ui.targets()).toEqual(['a:dev']));
    for (let i = 100; i < 200; i++) ui.task('a:dev').line(`line ${String(i)}`);
    await ui.see('line 199');
    for (let i = 0; i < 3; i++) ui.pointer.emit('mouse', { type: 'wheelUp', x: 60, y: 14 });
    await ui.see('line 190');
    await vi.waitFor(() => expect(ui.frame()).not.toContain('line 199'));
    await ui.key('\u001b[H');
    await ui.see('line 100');
    await ui.key('\u001b[F');
    await ui.see('line 199');
    await ui.key('\u001b[5~');
    await vi.waitFor(() => expect(ui.frame()).not.toContain('line 199'));
    await ui.key('\u001b[6~');
    await ui.see('line 199');
  });

  it('keeps the place being read when old lines are trimmed', async () => {
    const ui = await mount();
    await ui.key('r');
    await vi.waitFor(() => expect(ui.targets()).toEqual(['a:dev']));
    for (let i = 1000; i < 3000; i++) ui.task('a:dev').line(`line ${String(i)}`);
    await ui.see('line 2999');
    await ui.key('\u001b[H');
    await ui.see('line 1000');
    for (let i = 3000; i < 3050; i++) ui.task('a:dev').line(`line ${String(i)}`);
    await sleep(120);
    expect(ui.frame()).toContain('line 1000');
    await ui.key('\u001b[F');
    await ui.see('line 3049');
  });

  it('drags the log scrollbar', async () => {
    const ui = await mount();
    await ui.key('r');
    await vi.waitFor(() => expect(ui.targets()).toEqual(['a:dev']));
    for (let i = 100; i < 200; i++) ui.task('a:dev').line(`line ${String(i)}`);
    await ui.see('line 199');
    ui.pointer.emit('mouse', { type: 'down', x: 98, y: 21 });
    ui.pointer.emit('mouse', { type: 'drag', x: 98, y: 0 });
    await ui.see('line 100');
  });

  it('switches to Russian', async () => {
    const ui = await mount();
    await ui.key('L');
    await ui.see('Собрать все');
  });
});

describe('preferences', () => {
  it('reads the language and theme from the environment', () => {
    expect(detectLocale({ LANG: 'ru_RU.UTF-8' })).toBe('ru');
    expect(detectLocale({ LANG: 'ru_RU', DASH_LANG: 'en' })).toBe('en');
    expect(detectLocale({ LC_ALL: '', LANG: 'ru_RU' })).toBe('ru');
    expect(detectTheme({ COLORFGBG: '0;15' })).toBe('light');
    expect(detectTheme({})).toBe('dark');
  });

  const luminance = (hex: string) => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const inks = ['text', 'muted', 'accent', 'success', 'warning', 'danger'] as const;
  const papers = ['background', 'surface', 'selected', 'hover'] as const;

  it.each(Object.entries(THEMES))('%s theme text meets WCAG AA', (_, theme) => {
    for (const ink of inks) {
      for (const paper of papers) {
        const [low = 0, high = 0] = [luminance(theme[ink]), luminance(theme[paper])].sort(
          (a, b) => a - b,
        );
        expect((high + 0.05) / (low + 0.05), `${ink} on ${paper}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('messages', () => {
  const notices: Notice[] = [
    { kind: 'portBusy', port: 3000 },
    { kind: 'missing', app: 'Tauri', need: 'cargo' },
    { kind: 'busy', app: 'Next.js' },
    { kind: 'batchDone', built: 8, failed: 1, skipped: 1 },
  ];
  const details = ['3000', 'rustup', 'Next.js', '8'];

  it.each(Object.entries(MESSAGES))('%s explains every notice', (_, t) => {
    notices.forEach((notice, i) => expect(t.notice(notice)).toContain(details[i]));
  });

  it('clamps scrolling and resumes following at the end', () => {
    expect(clampScroll(-4, 50, 10)).toBe(0);
    expect(clampScroll(40, 50, 10)).toBeUndefined();
  });
});
