import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from './Switch';

describe('Switch', () => {
  it('toggles when uncontrolled', () => {
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Wi-Fi" onCheckedChange={onCheckedChange} />);
    const toggle = screen.getByRole('switch', { name: 'Wi-Fi' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveClass('bg-input');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(toggle).toHaveClass('bg-primary', 'justify-end');
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('respects the controlled value', () => {
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Sync" checked={false} onCheckedChange={onCheckedChange} />);
    const toggle = screen.getByRole('switch');
    fireEvent.click(toggle);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
  });

  it('toggles with the Space key on web (WAI-ARIA switch pattern)', () => {
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Bluetooth" onCheckedChange={onCheckedChange} />);
    const toggle = screen.getByRole('switch');
    const notPrevented = fireEvent.keyDown(toggle, { key: ' ' });
    expect(notPrevented).toBe(false);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('ignores presses when disabled', () => {
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Off" disabled onCheckedChange={onCheckedChange} />);
    fireEvent.click(screen.getByRole('switch'));
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});
