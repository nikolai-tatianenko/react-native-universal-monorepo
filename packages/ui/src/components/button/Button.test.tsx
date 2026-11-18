import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('renders an accessible button with design-system classes', () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveClass('bg-primary', 'rounded-md');
    expect(screen.getByText('Save')).toHaveClass('text-primary-foreground', 'font-medium');
  });

  it('applies variant and size classes', () => {
    render(
      <Button variant="outline" size="sm">
        Cancel
      </Button>,
    );
    expect(screen.getByRole('button')).toHaveClass('border-input', 'h-9');
    expect(screen.getByText('Cancel')).toHaveClass('text-foreground', 'text-sm');
  });

  it('calls onPress when pressed', () => {
    const onPress = vi.fn();
    render(<Button onPress={onPress}>Go</Button>);
    fireEvent.click(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('blocks presses and exposes state while loading', () => {
    const onPress = vi.fn();
    render(
      <Button loading onPress={onPress}>
        Saving
      </Button>,
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('lets callers override classes', () => {
    render(<Button className="rounded-full">Pill</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveClass('rounded-full');
    expect(button).not.toHaveClass('rounded-md');
  });
});
