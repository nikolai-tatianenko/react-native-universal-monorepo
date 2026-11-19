import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Text } from '../text/Text';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './Card';

describe('Card', () => {
  it('composes a surface with title, description and content', () => {
    render(
      <Card testID="card">
        <CardHeader>
          <CardTitle>Plan</CardTitle>
          <CardDescription>Monthly billing</CardDescription>
        </CardHeader>
        <CardContent>
          <Text>Body</Text>
        </CardContent>
      </Card>,
    );
    expect(screen.getByTestId('card')).toHaveClass('bg-card', 'border-border', 'rounded-xl');
    expect(screen.getByRole('heading', { level: 3, name: 'Plan' })).toBeInTheDocument();
    expect(screen.getByText('Monthly billing')).toHaveClass('text-muted-foreground');
    expect(screen.getByText('Body')).toHaveClass('text-card-foreground');
  });
});
