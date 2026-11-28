import { act, fireEvent, render, screen } from '@testing-library/react';
import { Platform } from 'react-native';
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
    // A short grace period lets the pointer reach the bubble (WCAG 1.4.13).
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  const hoverOpen = (trigger: HTMLElement) => {
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
    fireEvent.mouseEnter(trigger);
    act(() => {
      vi.advanceTimersByTime(300);
    });
  };
  const leave = (element: HTMLElement) => {
    fireEvent.pointerLeave(element, { pointerType: 'mouse' });
    fireEvent.mouseLeave(element);
  };

  it('stays open while the pointer moves onto the bubble, and hides after it leaves (WCAG 1.4.13)', () => {
    vi.useFakeTimers();
    renderTooltip();
    const trigger = screen.getByRole('button');
    hoverOpen(trigger);
    leave(trigger);
    const tooltip = screen.getByRole('tooltip');
    fireEvent.mouseEnter(tooltip);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.mouseLeave(tooltip);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('stays open while the trigger keeps keyboard focus, even when the pointer leaves', () => {
    vi.useFakeTimers();
    renderTooltip();
    const trigger = screen.getByRole('button');
    fireEvent.focus(trigger);
    hoverOpen(trigger);
    leave(trigger);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.blur(trigger);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('a hover back onto the trigger cancels the pending hide', () => {
    vi.useFakeTimers();
    renderTooltip();
    const trigger = screen.getByRole('button');
    hoverOpen(trigger);
    leave(trigger);
    hoverOpen(trigger);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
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

  describe('native long press', () => {
    const platform = Platform as { OS: string };
    const os = platform.OS;
    afterEach(() => {
      platform.OS = os;
    });

    interface Handlers {
      onLongPress?: () => void;
      onPressOut?: () => void;
    }
    const seen: Handlers = {};
    function Probe(props: Handlers) {
      Object.assign(seen, props);
      return null;
    }

    it('stays while the finger is down and hides hideAfter ms after release', () => {
      vi.useFakeTimers();
      platform.OS = 'ios';
      render(
        <Tooltip content="Copy to clipboard" hideAfter={1500}>
          <Probe />
        </Tooltip>,
      );
      act(() => {
        seen.onLongPress?.();
      });
      expect(screen.getByRole('tooltip')).toHaveTextContent('Copy to clipboard');
      act(() => {
        vi.advanceTimersByTime(4000);
      });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      act(() => {
        seen.onPressOut?.();
      });
      act(() => {
        vi.advanceTimersByTime(1499);
      });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('a short press that never long-pressed shows nothing', () => {
      platform.OS = 'android';
      render(
        <Tooltip content="Copy to clipboard">
          <Probe />
        </Tooltip>,
      );
      act(() => {
        seen.onPressOut?.();
      });
      expect(screen.queryByRole('tooltip')).toBeNull();
    });
  });
});
