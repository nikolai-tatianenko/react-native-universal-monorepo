import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Separator } from '../separator/Separator';
import { HStack, VStack } from './Stack';

describe('Stack', () => {
  it('maps layout props to token classes', () => {
    render(
      <>
        <VStack testID="v" gap={2} />
        <HStack testID="h" gap={6} justify="between" />
      </>,
    );
    expect(screen.getByTestId('v')).toHaveClass('flex-col', 'gap-2');
    expect(screen.getByTestId('h')).toHaveClass(
      'flex-row',
      'items-center',
      'gap-6',
      'justify-between',
    );
  });
});

describe('Separator', () => {
  it('is decorative by default and semantic on request', () => {
    render(
      <>
        <Separator testID="d" />
        <Separator decorative={false} orientation="vertical" />
      </>,
    );
    expect(screen.getByTestId('d')).toHaveAttribute('aria-hidden', 'true');
    const separator = screen.getByRole('separator');
    expect(separator).toHaveAttribute('aria-orientation', 'vertical');
    expect(separator).toHaveClass('w-px');
  });
});
