import { render } from 'ink';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { APPS } from './core/catalog.ts';
import { childEnvironment, hasRequirement, isPortBusy } from './core/environment.ts';
import { createManager } from './core/manager.ts';
import { createTerminalInput, MOUSE_OFF } from './core/mouse.ts';
import { createNxLauncher } from './core/process.ts';
import Dashboard from './ui/Dashboard.tsx';
import { detectLocale } from './ui/i18n.ts';
import { detectTheme } from './ui/theme.ts';

if (!process.stdin.isTTY || !process.stdout.isTTY) {
  console.error('The dashboard needs an interactive terminal. Run `pnpm dash` in one.');
  process.exit(1);
}

const root = fileURLToPath(new URL('../../../', import.meta.url));
const env = childEnvironment(process.env);
const manager = createManager(APPS, {
  launch: createNxLauncher(root, env),
  has: (need) => hasRequirement(need, root, env),
  portBusy: isPortBusy,
});
const input = createTerminalInput(process.stdin);

function openUrl(url: string) {
  const command = process.platform === 'darwin' ? 'open' : 'xdg-open';
  const child = spawn(command, [url], { detached: true, stdio: 'ignore' });
  child.on('error', () => undefined);
  child.unref();
}

// A closed terminal makes writes fail. That must not crash the cleanup of child processes.
for (const stream of [process.stdout, process.stderr]) stream.on('error', () => undefined);

const app = render(
  <Dashboard
    apps={APPS}
    manager={manager}
    mouse={input.onMouse}
    initialLocale={detectLocale(process.env)}
    initialTheme={detectTheme(process.env)}
    openUrl={openUrl}
  />,
  {
    stdin: input.stdin,
    alternateScreen: true,
    incrementalRendering: true,
    interactive: true,
    exitOnCtrlC: false,
  },
);

// The last line of defence against orphaned servers and a terminal stuck in mouse mode.
process.on('exit', () => {
  manager.killNow();
  if (process.stdout.isTTY) process.stdout.write(MOUSE_OFF);
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    void manager.shutdown().finally(() => {
      app.unmount();
      process.exit(0);
    });
  });
}

try {
  await app.waitUntilExit();
} finally {
  await manager.shutdown();
  input.close();
}
