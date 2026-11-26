import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toast, Toaster } from './Toast';
import { DEFAULT_TOAST_DURATION, toast } from './toast-store';

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('toast() + <Toaster />', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    act(() => toast.dismiss());
    vi.useRealTimers();
  });

  it('renders queued toasts inside a polite live region', () => {
    render(<Toaster />);
    const region = screen.getByRole('status', { name: 'Notifications' });
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toBeEmptyDOMElement();

    act(() => {
      toast({ title: 'Saved', description: 'Your profile was updated.' });
    });
    expect(region).toHaveTextContent('Saved');
    expect(region).toHaveTextContent('Your profile was updated.');
  });

  it('applies the variant classes', () => {
    render(<Toaster />);
    let ids: string[] = [];
    act(() => {
      ids = [toast('Plain'), toast.success('Uploaded'), toast.danger('Failed')];
    });
    const [plain, success, danger] = ids.map((id) => screen.getByTestId(id));
    expect(plain).toHaveClass('bg-card', 'border-border');
    expect(success).toHaveClass('bg-success');
    expect(danger).toHaveClass('bg-danger');
    expect(screen.getByText('Failed')).toHaveClass('text-danger-foreground');
  });

  it('auto-dismisses after the duration', () => {
    render(<Toaster />);
    act(() => {
      toast('Gone soon');
    });
    advance(DEFAULT_TOAST_DURATION - 1);
    expect(screen.getByText('Gone soon')).toBeInTheDocument();
    advance(1);
    expect(screen.queryByText('Gone soon')).not.toBeInTheDocument();
  });

  it('pauses auto-dismiss while hovered and keeps the time left', () => {
    render(<Toaster />);
    let id = '';
    act(() => {
      id = toast({ title: 'Hover me', duration: 1000 });
    });
    advance(600);
    fireEvent.pointerEnter(screen.getByTestId(id), { pointerType: 'mouse' });
    advance(5000);
    expect(screen.getByText('Hover me')).toBeInTheDocument();

    fireEvent.pointerLeave(screen.getByTestId(id), { pointerType: 'mouse' });
    advance(399);
    expect(screen.getByText('Hover me')).toBeInTheDocument();
    advance(1);
    expect(screen.queryByText('Hover me')).not.toBeInTheDocument();
  });

  it('pauses auto-dismiss while pressed', () => {
    render(<Toaster />);
    let id = '';
    act(() => {
      id = toast({ title: 'Hold me', duration: 1000 });
    });
    fireEvent.mouseDown(screen.getByTestId(id), { button: 0, buttons: 1 });
    advance(5000);
    expect(screen.getByText('Hold me')).toBeInTheDocument();

    fireEvent.mouseUp(screen.getByTestId(id), { button: 0 });
    advance(1000);
    expect(screen.queryByText('Hold me')).not.toBeInTheDocument();
  });

  it('dismisses from the close button with a localized name', () => {
    render(<Toaster dismissLabel="Schließen" />);
    act(() => {
      toast({ title: 'Closable', duration: Infinity });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(screen.queryByText('Closable')).not.toBeInTheDocument();
  });

  it('restarts the clock when a toast is replaced through its id', () => {
    render(<Toaster />);
    act(() => {
      toast({ id: 'save', title: 'Saving…', duration: 1000 });
    });
    advance(800);
    act(() => {
      toast({ id: 'save', title: 'Saved', duration: 1000 });
    });
    advance(500);
    expect(screen.getByText('Saved')).toBeInTheDocument();
    advance(600);
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });

  it('shows at most `limit` toasts, newest last', () => {
    render(<Toaster limit={2} />);
    act(() => {
      toast('one');
      toast('two');
      toast('three');
    });
    expect(screen.queryByText('one')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/two.*three/);
  });

  it('drops toasts pushed out by `limit` instead of showing them later', () => {
    render(<Toaster limit={3} />);
    act(() => {
      ['A', 'B', 'C', 'D'].forEach((title) => toast(title));
    });
    expect(screen.queryByText('A')).not.toBeInTheDocument();

    // B, C and D time out together; the stale A must not surface afterwards.
    advance(DEFAULT_TOAST_DURATION);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('does not bring back a pushed-out toast when newer ones are closed', () => {
    render(<Toaster limit={1} />);
    let newer = '';
    act(() => {
      toast({ title: 'old', duration: Infinity });
      newer = toast({ title: 'new', duration: Infinity });
    });
    act(() => {
      toast.dismiss(newer);
    });
    expect(screen.queryByText('old')).not.toBeInTheDocument();
  });

  it('replaces a toast that reuses an id', () => {
    render(<Toaster />);
    act(() => {
      toast({ id: 'upload', title: 'Uploading…', duration: Infinity });
      toast.success({ id: 'upload', title: 'Uploaded' });
    });
    expect(screen.queryByText('Uploading…')).not.toBeInTheDocument();
    expect(screen.getByTestId('upload')).toHaveClass('bg-success');
  });
});

describe('Toast', () => {
  it('renders without a close button when it cannot be dismissed', () => {
    render(<Toast title="Static" />);
    expect(screen.getByText('Static')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
