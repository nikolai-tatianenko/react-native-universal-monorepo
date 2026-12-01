import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ShowcaseScreen } from './ShowcaseScreen';

describe('ShowcaseScreen (web)', () => {
  it('renders the host name and component gallery', () => {
    render(<ShowcaseScreen host="Vitest" />);
    expect(
      screen.getByRole('heading', { level: 1, name: /^One interface\.\s*Every device\.$/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('Vitest')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Primary' })).toBeInTheDocument();
  });

  it('shows device info from the web bridge', async () => {
    render(<ShowcaseScreen host="Vitest" />);
    expect(await screen.findByText('web')).toBeInTheDocument();
  });

  it('hashes through the platform bridge', async () => {
    render(<ShowcaseScreen host="Vitest" />);
    fireEvent.change(screen.getByDisplayValue('hello, universal world'), {
      target: { value: 'abc' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hash' }));
    await waitFor(() => {
      expect(
        screen.getByText('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'),
      ).toBeInTheDocument();
    });
  });

  it('switches theme via data-theme', () => {
    render(<ShowcaseScreen host="Vitest" />);
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByRole('radio', { name: 'Auto' }));
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('validates the email field', () => {
    render(<ShowcaseScreen host="Vitest" />);
    fireEvent.change(screen.getByPlaceholderText('you@company.com'), {
      target: { value: 'nope' },
    });
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
  });

  it('switches tabs and toggles the terms checkbox', () => {
    render(<ShowcaseScreen host="Vitest" />);
    expect(screen.getByText('Usage this month and recent activity.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Members' }));
    expect(screen.getByText('People who can open this workspace.')).toBeInTheDocument();

    const terms = screen.getByRole('checkbox', { name: 'Accept the terms' });
    expect(terms).not.toBeChecked();
    fireEvent.click(terms);
    expect(terms).toBeChecked();
  });

  it('opens the dialog and shows a toast from the overlays section', async () => {
    render(<ShowcaseScreen host="Vitest" />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
    expect(await screen.findByText('Changes are visible to your team.')).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByText('Changes are visible to your team.')).toBeNull();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Show toast' }));
    expect(await screen.findByText('Your changes are live.')).toBeInTheDocument();
  });
});
