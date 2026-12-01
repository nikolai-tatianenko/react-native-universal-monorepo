import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import type { Snapshot } from './monitor.ts';

export function DashboardView({
  data,
  selected = 0,
  onlyRunning = false,
}: {
  data: Snapshot;
  selected?: number;
  onlyRunning?: boolean;
}) {
  const rows = data.rows.filter((row) => !onlyRunning || row.status === 'running');
  const current = rows[selected];
  return h(
    Box,
    { flexDirection: 'column', padding: 1 },
    h(Text, { bold: true, color: 'cyan' }, 'universal-ds  /  workspace dashboard'),
    h(
      Text,
      { dimColor: true },
      `${data.rows.filter((row) => row.status === 'running').length} running · ${data.rows.length} projects · refresh 2s`,
    ),
    h(Text, {}, ''),
    ...rows.map((row, index) =>
      h(
        Text,
        { key: row.id, color: index === selected ? 'cyan' : undefined },
        `${index === selected ? '›' : ' '} ${row.id.padEnd(19)} ${row.status.padEnd(8)} ${row.port ? `:${row.port} ${row.portOpen ? 'open' : 'closed'}` : 'no fixed port'}`,
      ),
    ),
    rows.length === 0 ? h(Text, { dimColor: true }, 'No running projects detected.') : null,
    h(Text, {}, ''),
    current
      ? h(
          Text,
          {},
          `PID ${current.pids.join(', ') || '—'}  ·  pnpm exec nx run ${current.id}:${current.target}`,
        )
      : null,
    h(Text, { dimColor: true }, 'Open port = listener detected; it may belong to another service.'),
    ...data.warnings.map((warning) => h(Text, { key: warning, color: 'yellow' }, warning)),
    h(Text, { dimColor: true }, 'Read-only snapshot. Run pnpm dashboard for interactive controls.'),
  );
}
