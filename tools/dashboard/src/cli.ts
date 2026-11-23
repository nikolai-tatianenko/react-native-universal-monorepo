import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createElement as h } from 'react';
import { renderToString } from 'ink';
import { discover, snapshot } from './monitor.ts';
import { DashboardView } from './view.ts';

const args = process.argv.slice(2).filter((arg) => arg !== '--');
if (args.some((arg) => !['--once', '--json', '--help'].includes(arg))) {
  console.error('Unknown option. Usage: pnpm dashboard [--once | --json]');
  process.exitCode = 1;
} else if (args.includes('--help')) {
  console.log(
    'pnpm dashboard [--once | --json]\nInteractive dashboard with mouse: run, stop, build and logs. Keys: ↑/↓ select, r run/stop, b build, q quit (stops owned tasks). --once/--json inspect existing processes without changing them.\nProcess inspection supports macOS/Linux; Windows shows unknown process status.',
  );
} else {
  try {
    const root = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
    const projects = await discover(root);
    if (args.includes('--json')) console.log(JSON.stringify(await snapshot(projects), null, 2));
    else if (args.includes('--once') || !process.stdin.isTTY || !process.stdout.isTTY) {
      process.stdout.write(
        renderToString(h(DashboardView, { data: await snapshot(projects) }), {
          columns: process.stdout.isTTY ? process.stdout.columns : 100,
        }),
      );
    } else {
      await import('./main.tsx');
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Dashboard failed');
    process.exitCode = 1;
  }
}
