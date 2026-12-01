import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { tokens } from '@universal-ds/tokens';
import { getColorSchemePreference, setColorScheme, useResolvedColorScheme } from './color-scheme';
import { useTokenColor } from './use-token-color';

function Probe() {
  const scheme = useResolvedColorScheme();
  const background = useTokenColor('background');
  return <span data-testid="probe">{`${scheme}:${background}`}</span>;
}

/** Run an update and flush the MutationObserver microtask inside act(). */
const update = (fn: () => void) =>
  act(async () => {
    fn();
    await Promise.resolve();
  });

describe('color scheme (web)', () => {
  afterEach(() => setColorScheme('system'));

  it('writes data-theme on <html> and re-renders subscribers', async () => {
    render(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent(`light:${tokens.color.light.background}`);

    await update(() => {
      setColorScheme('dark');
    });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(getColorSchemePreference()).toBe('dark');
    expect(screen.getByTestId('probe')).toHaveTextContent(`dark:${tokens.color.dark.background}`);

    await update(() => {
      setColorScheme('system');
    });
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(getColorSchemePreference()).toBe('system');
  });

  it('follows data-theme changes made outside the API (e.g. Storybook toolbar)', async () => {
    render(<Probe />);
    await update(() => {
      document.documentElement.setAttribute('data-theme', 'dark');
    });
    expect(screen.getByTestId('probe')).toHaveTextContent('dark:');
  });
});
