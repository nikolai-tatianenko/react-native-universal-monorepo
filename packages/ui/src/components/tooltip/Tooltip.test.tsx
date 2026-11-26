import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../button/Button';
import { Tooltip } from './Tooltip';

afterEach(() => {
  vi.useRealTimers();
});

const renderTooltip = (props: Partial<Parameters<typeof Tooltip>[0]> = {}) =>
  render(
    <Tooltip content="Copy to clipboard" {...props}>
      <Button>Copy</Button>
    </Tooltip>,
  );

describe('Tooltip', () => {
  it('shows on keyboard focus and describes the trigger', () => {
    renderTooltip();
    const trigger = screen.getByRole('button', { name: 'Copy' });
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(trigger).not.toHaveAttribute('aria-describedby');

    fireEvent.focus(trigger);
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('Copy to clipboard');
    expect(tooltip).toHaveClass('bg-foreground');
    expect(trigger).toHaveAccessibleDescription('Copy to clipboard');

    fireEvent.blur(trigger);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('closes on Escape', () => {
    renderTooltip();
    fireEvent.focus(screen.getByRole('button'));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('shows on hover after the delay and hides on leave', () => {
    vi.useFakeTimers();
    renderTooltip({ delay: 200 });
    const trigger = screen.getByRole('button');
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
    fireEvent.mouseEnter(trigger);
    expect(screen.queryByRole('tooltip')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
    fireEvent.mouseLeave(trigger);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('keeps the trigger handlers and supports the controlled state', () => {
    const onFocus = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <Tooltip content="Saved" open={false} onOpenChange={onOpenChange}>
        <Button onFocus={onFocus}>Save</Button>
      </Tooltip>,
    );
    fireEvent.focus(screen.getByRole('button'));
    expect(onFocus).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('still presses the trigger on web after a slow (long) click', () => {
    // react-native-web cancels onPress after its ~450 ms long-press timer
    // whenever the Pressable has an onLongPress, so the web trigger must not get one.
    vi.useFakeTimers();
    const onPress = vi.fn();
    render(
      <Tooltip content="Copy link">
        <Button onPress={onPress}>Copy</Button>
      </Tooltip>,
    );
    const trigger = screen.getByRole('button');
    fireEvent.mouseDown(trigger, { button: 0, buttons: 1 });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    fireEvent.mouseUp(trigger, { button: 0 });
    fireEvent.click(trigger);
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('places the bubble below the trigger with side="bottom"', () => {
    renderTooltip({ side: 'bottom', defaultOpen: true });
    expect(screen.getByRole('tooltip')).toHaveClass('top-full');
  });
});
