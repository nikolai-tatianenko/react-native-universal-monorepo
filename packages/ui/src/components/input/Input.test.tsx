import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Input } from './Input';

describe('Input', () => {
  it('renders a styled text field and reports changes', () => {
    const onChangeText = vi.fn();
    render(<Input placeholder="Email" onChangeText={onChangeText} />);
    const input = screen.getByPlaceholderText('Email');
    expect(input).toHaveClass('border-input', 'bg-background', 'rounded-md');
    fireEvent.change(input, { target: { value: 'a@b.co' } });
    expect(onChangeText).toHaveBeenCalledWith('a@b.co');
  });

  it('marks invalid state for assistive tech and styling', () => {
    render(<Input placeholder="Email" invalid />);
    const input = screen.getByPlaceholderText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveClass('border-danger');
  });

  it('is read-only when disabled', () => {
    render(<Input placeholder="Name" disabled />);
    const input = screen.getByPlaceholderText('Name');
    expect(input).toHaveAttribute('readonly');
    expect(input).toHaveClass('opacity-50');
  });
});
