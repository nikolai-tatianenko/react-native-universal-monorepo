import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RUNTIMES, RuntimeStrip, currentRuntime } from './RuntimeStrip';

describe('currentRuntime', () => {
  it.each([
    ['Vite', 'Vite'],
    ['Next.js', 'Next.js'],
    ['Extension', 'Extension'],
    ['Expo · iOS', 'iOS'],
    ['Expo · Android', 'Android'],
  ])('lights the %s host as %s', (host, runtime) => {
    expect(currentRuntime(host)).toBe(runtime);
  });

  it('keeps a host it does not know', () => {
    expect(currentRuntime('Expo · Web')).toBe('Expo · Web');
  });
});

describe('RuntimeStrip', () => {
  it('lists every runtime and marks the one rendering it, named as the host', () => {
    render(<RuntimeStrip host="Expo · iOS" />);
    const list = screen.getByRole('list', { name: 'Runtimes' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(RUNTIMES.length);
    const current = screen.getByTestId('runtime-current');
    expect(current).toHaveAttribute('aria-current', 'true');
    expect(current).toHaveTextContent('Expo · iOS');
    expect(screen.queryByTestId('runtime-iOS')).toBeNull();
  });

  it('adds a chip for an unknown host instead of lighting nothing', () => {
    render(<RuntimeStrip host="Vitest" />);
    expect(screen.getAllByRole('listitem')).toHaveLength(RUNTIMES.length + 1);
    expect(screen.getByTestId('runtime-current')).toHaveTextContent('Vitest');
  });
});
