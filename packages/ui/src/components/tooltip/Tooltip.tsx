import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Platform, type BlurEvent, type FocusEvent, type MouseEvent } from 'react-native';
import { tv, type VariantProps } from 'tailwind-variants';
import { RNText, View } from '../../lib/primitives';
import { useControllableState } from '../../lib/use-controllable-state';
import { webAria } from '../../lib/web-a11y';

export const tooltipVariants = tv({
  slots: {
    root: 'relative self-start',
    bubble: [
      'absolute left-0 z-50 rounded-md bg-foreground px-3 py-1.5 shadow-md',
      'max-w-64 native:w-56 web:w-max',
    ],
    text: 'text-sm text-background',
  },
  variants: {
    side: {
      top: { bubble: 'bottom-full mb-2' },
      bottom: { bubble: 'top-full mt-2' },
    },
  },
  defaultVariants: { side: 'top' },
});

/** Props the tooltip adds to its trigger; any Pressable-based component accepts them. */
interface TriggerProps {
  onHoverIn?: ((event: MouseEvent) => unknown) | null;
  onHoverOut?: ((event: MouseEvent) => unknown) | null;
  onFocus?: ((event: FocusEvent) => unknown) | null;
  onBlur?: ((event: BlurEvent) => unknown) | null;
  onLongPress?: ((...args: never[]) => unknown) | null;
  onPressOut?: ((...args: never[]) => unknown) | null;
  accessibilityHint?: string;
}

export type TooltipProps = Omit<ComponentProps<typeof View>, 'children'> &
  VariantProps<typeof tooltipVariants> & {
    /** Short, non-interactive description of the trigger. */
    content: ReactNode;
    /** One Pressable-based element (Button, Pressable, Switch, ...). */
    children: ReactElement<TriggerProps>;
    /** Controlled open state. */
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    /** Hover delay before showing, in ms (focus shows immediately). */
    delay?: number;
    /** On web, how long the tooltip waits after the pointer leaves, in ms, so it can reach the bubble. */
    hideDelay?: number;
    /** On native, how long a long-press tooltip stays visible after release, in ms. */
    hideAfter?: number;
  };

/**
 * Tooltip (`role="tooltip"`) for a single trigger.
 *
 * Web: shows on hover (after `delay`) and on keyboard focus; while open the
 * trigger is `aria-describedby` the tooltip. Meets WCAG 1.4.13: Escape dismisses
 * it, the pointer can move onto the bubble (`hideDelay` bridges the gap), and it
 * stays while the trigger keeps focus or either element keeps the pointer.
 * Native: shows on long press, stays while the finger is down and hides
 * `hideAfter` ms after release; a string `content` is also
 * the trigger's accessibility hint, so screen-reader users get it without the
 * gesture.
 */
export function Tooltip({
  content,
  children,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  delay = 300,
  hideDelay = 100,
  hideAfter = 1500,
  side,
  className,
  ...props
}: TooltipProps) {
  const [open, setOpen] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const id = useId();
  // A hover waiting out `delay`, and a native long-press tooltip waiting out `hideAfter`.
  const [pending, setPending] = useState(false);
  const [transient, setTransient] = useState(false);
  // The pointer left the trigger or bubble; hide unless it comes back within `hideDelay`.
  const [closing, setClosing] = useState(false);
  // Refs, not state: react-native-web's hover listener can hold a stale closure.
  const focused = useRef(false);
  // Native: a long press opened the tooltip and the finger is still down.
  const [held, setHeld] = useState(false);
  const styles = tooltipVariants({ side });

  useEffect(() => {
    if (!pending) return undefined;
    const timer = setTimeout(() => {
      setPending(false);
      setOpen(true);
    }, delay);
    return () => clearTimeout(timer);
  }, [pending, delay, setOpen]);

  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(() => {
      setClosing(false);
      setOpen(false);
    }, hideDelay);
    return () => clearTimeout(timer);
  }, [closing, hideDelay, setOpen]);

  useEffect(() => {
    if (!open || !transient) return undefined;
    const timer = setTimeout(() => {
      setTransient(false);
      setOpen(false);
    }, hideAfter);
    return () => clearTimeout(timer);
  }, [open, transient, hideAfter, setOpen]);

  useEffect(() => {
    if (!open || Platform.OS !== 'web') return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  // No `open` checks here: react-native-web's hover listener can hold a stale
  // closure from when the hover started.
  const show = () => {
    setPending(false);
    setClosing(false);
    setOpen(true);
  };
  const hide = () => {
    setPending(false);
    setTransient(false);
    setClosing(false);
    setOpen(false);
  };
  const pointerLeft = () => {
    setPending(false);
    if (!focused.current) setClosing(true);
  };

  const child = children.props;
  const trigger = cloneElement(children, {
    onHoverIn: (event: MouseEvent) => {
      setClosing(false);
      if (delay > 0) setPending(true);
      else show();
      child.onHoverIn?.(event);
    },
    onHoverOut: (event: MouseEvent) => {
      pointerLeft();
      child.onHoverOut?.(event);
    },
    onFocus: (event: FocusEvent) => {
      focused.current = true;
      show();
      child.onFocus?.(event);
    },
    onBlur: (event: BlurEvent) => {
      focused.current = false;
      hide();
      child.onBlur?.(event);
    },
    // Native only: on web a non-null onLongPress makes react-native-web cancel
    // onPress after a slow click or tap, so the child's own handler passes through.
    ...(Platform.OS !== 'web'
      ? {
          onLongPress: (...args: never[]) => {
            setHeld(true);
            show();
            child.onLongPress?.(...args);
          },
          onPressOut: (...args: never[]) => {
            if (held) {
              setHeld(false);
              setTransient(true);
            }
            child.onPressOut?.(...args);
          },
        }
      : {}),
    ...(Platform.OS !== 'web' && typeof content === 'string'
      ? { accessibilityHint: child.accessibilityHint ?? content }
      : {}),
    ...webAria({ 'aria-describedby': open ? id : undefined }),
  });

  return (
    <View className={styles.root({ className })} {...props}>
      {trigger}
      {open ? (
        <View
          nativeID={id}
          role="tooltip"
          aria-live="polite"
          className={styles.bubble()}
          // react-native-web forwards these DOM handlers; React Native's View types omit them.
          {...(Platform.OS === 'web'
            ? { onMouseEnter: () => setClosing(false), onMouseLeave: pointerLeft }
            : {})}
        >
          {typeof content === 'string' ? (
            <RNText className={styles.text()}>{content}</RNText>
          ) : (
            content
          )}
        </View>
      ) : null}
    </View>
  );
}
