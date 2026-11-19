import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';

describe('Badge', () => {
  it.each([
    ['success', 'bg-success', 'text-success-foreground'],
    ['danger', 'bg-danger', 'text-danger-foreground'],
    ['outline', 'border-border', 'text-foreground'],
  ] as const)('%s variant', (variant, surface, label) => {
    render(
      <Badge variant={variant} testID="badge">
        New
      </Badge>,
    );
    expect(screen.getByTestId('badge')).toHaveClass(surface);
    expect(screen.getByText('New')).toHaveClass(label);
  });
});
