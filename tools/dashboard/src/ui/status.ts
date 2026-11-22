import type { AppState, BuildStatus, RunStatus } from '../core/manager.ts';
import type { Theme } from './theme.ts';

const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';

export const spinner = (now: number) => SPINNER.charAt(Math.floor(now / 250) % SPINNER.length);

export function runBadge(status: RunStatus, now: number): { icon: string; tone: keyof Theme } {
  switch (status) {
    case 'idle':
      return { icon: '○', tone: 'muted' };
    case 'starting':
    case 'stopping':
      return { icon: spinner(now), tone: 'warning' };
    case 'running':
      return { icon: '●', tone: 'success' };
    case 'failed':
      return { icon: '✗', tone: 'danger' };
  }
}

export function buildBadge(status: BuildStatus, now: number): { icon: string; tone: keyof Theme } {
  switch (status) {
    case 'idle':
    case 'cancelled':
      return { icon: '·', tone: 'muted' };
    case 'queued':
      return { icon: '…', tone: 'warning' };
    case 'building':
      return { icon: spinner(now), tone: 'warning' };
    case 'built':
      return { icon: '✓', tone: 'success' };
    case 'failed':
      return { icon: '✗', tone: 'danger' };
  }
}

export function duration(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return seconds < 60
    ? `${String(seconds)}s`
    : `${String(Math.floor(seconds / 60))}m${String(seconds % 60).padStart(2, '0')}s`;
}

export function buildTime(state: AppState, now: number): string {
  if (state.buildSince !== undefined) return duration(now - state.buildSince);
  return state.buildMs === undefined ? '' : duration(state.buildMs);
}
