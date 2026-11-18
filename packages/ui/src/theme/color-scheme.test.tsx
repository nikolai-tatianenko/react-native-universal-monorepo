import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { tokens } from '@nt-ui/tokens';
import { getColorSchemePreference, setColorScheme, useResolvedColorScheme } from './color-scheme';
import { useTokenColor } from './use-token-color';

function Probe() {
  const scheme = useResolvedColorScheme();
  const background = useTokenColor('background');
  return <span data-testid="probe">{`${scheme}:${background}`}</span>;
}

describe('color scheme (web)', () => {
  afterEach(() => setColorScheme('system'));

  it('writes data-theme on <html> and re-renders subscribers', async () => {
    render(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent(`light:${tokens.color.light.background}`);

    await act(async () => setColorScheme('dark'));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(getColorSchemePreference()).toBe('dark');
    expect(screen.getByTestId('probe')).toHaveTextContent(`dark:${tokens.color.dark.background}`);

    await act(async () => setColorScheme('system'));
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(getColorSchemePreference()).toBe('system');
  });

  it('follows data-theme changes made outside the API (e.g. Storybook toolbar)', async () => {
    render(<Probe />);
    await act(async () => {
      document.documentElement.setAttribute('data-theme', 'dark');
    });
    expect(screen.getByTestId('probe')).toHaveTextContent('dark:');
  });
});
