import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';

describe('Checkbox', () => {
  it('is named by its visible label and toggles on press', () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox label="Accept terms" onCheckedChange={onCheckedChange} />);
    const box = screen.getByRole('checkbox', { name: 'Accept terms' });
    expect(box).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(box);
    expect(box).toHaveAttribute('aria-checked', 'true');
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('toggles with Space on web and is keyboard focusable', () => {
    render(<Checkbox aria-label="Subscribe" />);
    const box = screen.getByRole('checkbox', { name: 'Subscribe' });
    expect(box).toHaveAttribute('tabindex', '0');
    expect(fireEvent.keyDown(box, { key: ' ' })).toBe(false);
    expect(box).toHaveAttribute('aria-checked', 'true');
    fireEvent.keyDown(box, { key: ' ' });
    expect(box).toHaveAttribute('aria-checked', 'false');
  });

  it('respects the controlled value', () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox label="Remember me" checked onCheckedChange={onCheckedChange} />);
    const box = screen.getByRole('checkbox');
    fireEvent.click(box);
    expect(onCheckedChange).toHaveBeenCalledWith(false);
    expect(box).toHaveAttribute('aria-checked', 'true');
  });

  it('exposes invalid state and ignores input when disabled', () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox label="Required" invalid disabled onCheckedChange={onCheckedChange} />);
    const box = screen.getByRole('checkbox');
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(box);
    fireEvent.keyDown(box, { key: ' ' });
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});
