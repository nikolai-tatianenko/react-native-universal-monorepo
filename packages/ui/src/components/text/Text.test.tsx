import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TextClassContext } from '../../lib/text-class-context';
import { Heading } from '../heading/Heading';
import { Text } from './Text';

describe('Text', () => {
  it('uses foreground color by default', () => {
    render(<Text>Hello</Text>);
    expect(screen.getByText('Hello')).toHaveClass('text-foreground', 'text-base');
  });

  it('supports variants', () => {
    render(<Text variant="muted">Hint</Text>);
    expect(screen.getByText('Hint')).toHaveClass('text-muted-foreground', 'text-sm');
  });

  it('inherits classes from a container, explicit className wins', () => {
    render(
      <TextClassContext.Provider value="text-primary-foreground">
        <Text>Inherited</Text>
        <Text className="text-danger">Override</Text>
      </TextClassContext.Provider>,
    );
    expect(screen.getByText('Inherited')).toHaveClass('text-primary-foreground');
    expect(screen.getByText('Inherited')).not.toHaveClass('text-foreground');
    expect(screen.getByText('Override')).toHaveClass('text-danger');
  });
});

describe('Heading', () => {
  it('exposes heading semantics with a level', () => {
    render(<Heading level={1}>Title</Heading>);
    const heading = screen.getByRole('heading', { level: 1, name: 'Title' });
    expect(heading).toHaveClass('text-4xl', 'font-bold');
  });
});
