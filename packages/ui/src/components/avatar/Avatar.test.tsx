import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar, initials } from './Avatar';

describe('initials', () => {
  it.each([
    ['Ada Lovelace', 'AL'],
    ['grace', 'G'],
    ['  Alan Mathison Turing ', 'AT'],
    ['', ''],
  ])('%s -> %s', (name, expected) => expect(initials(name)).toBe(expected));
});

describe('Avatar', () => {
  it('falls back to initials with an accessible name', () => {
    render(<Avatar name="Ada Lovelace" size="lg" />);
    const avatar = screen.getByRole('img', { name: 'Ada Lovelace' });
    expect(avatar).toHaveClass('h-14', 'w-14', 'rounded-full');
    expect(screen.getByText('AL')).toBeInTheDocument();
  });
});
