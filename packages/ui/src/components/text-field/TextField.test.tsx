import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TextField } from './TextField';

describe('TextField', () => {
  it('names the input by its label and describes it with the helper text', () => {
    render(<TextField label="Email" helperText="We never share it." placeholder="you@x.dev" />);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAccessibleDescription('We never share it.');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(screen.getByText('We never share it.')).toHaveClass('text-muted-foreground');
  });

  it('replaces the helper with the error and marks the input invalid', () => {
    render(<TextField label="Email" helperText="Work email" error="Enter a valid email." />);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter a valid email.');
    expect(input).toHaveClass('border-danger');
    expect(screen.queryByText('Work email')).toBeNull();
    const message = screen.getByText('Enter a valid email.');
    expect(message).toHaveClass('text-danger');
    expect(message).toHaveAttribute('aria-live', 'polite');
  });

  it('marks required fields and focuses the input when the label is pressed', () => {
    render(<TextField label="Name" required />);
    const input = screen.getByRole('textbox', { name: /Name/ });
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).not.toHaveAttribute('aria-describedby');
    fireEvent.click(screen.getByText('Name'));
    expect(input).toHaveFocus();
  });

  it('passes input props through', () => {
    const onChangeText = vi.fn();
    render(<TextField label="City" onChangeText={onChangeText} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'City' }), {
      target: { value: 'Kyiv' },
    });
    expect(onChangeText).toHaveBeenCalledWith('Kyiv');
  });
});
