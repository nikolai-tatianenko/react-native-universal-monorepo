import { useCallback, useEffect, useRef, useSyncExternalStore, type ComponentProps } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { tv, type VariantProps } from 'tailwind-variants';
import { Pressable, View } from '../../lib/primitives';
import { useSafeAreaInsets } from '../../lib/safe-area';
import { TextClassContext } from '../../lib/text-class-context';
import { Text } from '../text/Text';
import {
  getServerToasts,
  getToasts,
  subscribeToasts,
  toast,
  type ToastRecord,
  type ToastVariant,
} from './toast-store';

export const toastVariants = tv({
  slots: {
    base: [
      'w-full max-w-sm flex-row items-start gap-3 rounded-lg border p-4 shadow-lg',
      'web:outline-none',
    ],
    title: 'text-sm font-semibold',
    description: 'text-sm',
    close: [
      'h-6 w-6 items-center justify-center rounded-sm opacity-70',
      'web:outline-none web:hover:opacity-100 web:focus-visible:opacity-100 web:focus-visible:ring-2 web:focus-visible:ring-ring',
    ],
  },
  variants: {
    variant: {
      default: { base: 'border-border bg-card', title: 'text-card-foreground' },
      success: { base: 'border-transparent bg-success', title: 'text-success-foreground' },
      danger: { base: 'border-transparent bg-danger', title: 'text-danger-foreground' },
    },
  },
  defaultVariants: { variant: 'default' },
});

/** Text color the description and close icon of each variant inherit. */
const toneText: Record<ToastVariant, string> = {
  default: 'text-muted-foreground',
  success: 'text-success-foreground',
  danger: 'text-danger-foreground',
};

/**
 * Calls `onElapsed` after `duration` ms. `pause(reason)` / `resume(reason)`
 * stop and restart the clock, keeping the time left. Reasons (hover, press,
 * focus) can overlap: the clock restarts only when every one is gone.
 * `Infinity` never elapses. A new `restart` value (a replaced toast) starts the
 * full duration again.
 */
export function useAutoDismiss(duration: number, onElapsed: () => void, restart?: unknown) {
  const remaining = useRef(duration);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reasons = useRef(new Set<string>());
  const elapsed = useRef(onElapsed);

  useEffect(() => {
    elapsed.current = onElapsed;
  }, [onElapsed]);

  const start = useCallback(() => {
    if (!Number.isFinite(remaining.current)) return;
    startedAt.current = Date.now();
    timer.current = setTimeout(() => elapsed.current(), Math.max(0, remaining.current));
  }, []);

  const stop = useCallback(() => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    remaining.current -= Date.now() - startedAt.current;
  }, []);

  useEffect(() => {
    remaining.current = duration;
    if (reasons.current.size === 0) start();
    return stop;
  }, [duration, restart, start, stop]);

  const pause = useCallback(
    (reason: string) => {
      if (reasons.current.size === 0) stop();
      reasons.current.add(reason);
    },
    [stop],
  );

  const resume = useCallback(
    (reason: string) => {
      if (!reasons.current.delete(reason)) return;
      if (reasons.current.size === 0) start();
    },
    [start],
  );

  return { pause, resume };
}

export type ToastProps = Omit<ComponentProps<typeof Pressable>, 'children'> &
  VariantProps<typeof toastVariants> & {
    title: string;
    description?: string;
    /** Shows a close button that calls this. */
    onDismiss?: () => void;
    /** Accessible name of the close button (localize it). */
    dismissLabel?: string;
  };

/** One toast, without timing. Use it directly for static layouts and stories. */
export function Toast({
  title,
  description,
  variant = 'default',
  onDismiss,
  dismissLabel = 'Dismiss notification',
  className,
  ...props
}: ToastProps) {
  const styles = toastVariants({ variant });
  return (
    <TextClassContext.Provider value={toneText[variant]}>
      {/* Not a button: the Pressable only reports hover/press so auto-dismiss can pause. */}
      <Pressable accessible={false} tabIndex={-1} className={styles.base({ className })} {...props}>
        <View className="flex-1 gap-1">
          <Text className={styles.title()}>{title}</Text>
          {description ? <Text className={styles.description()}>{description}</Text> : null}
        </View>
        {onDismiss ? (
          <Pressable
            role="button"
            aria-label={dismissLabel}
            onPress={onDismiss}
            className={styles.close()}
          >
            <Text aria-hidden className="text-base leading-none">
              ✕
            </Text>
          </Pressable>
        ) : null}
      </Pressable>
    </TextClassContext.Provider>
  );
}

function TimedToast({ record, dismissLabel }: { record: ToastRecord; dismissLabel: string }) {
  const dismiss = useCallback(() => toast.dismiss(record.id), [record.id]);
  const { pause, resume } = useAutoDismiss(record.duration, dismiss, record);

  useEffect(() => {
    // VoiceOver does not follow live regions on views: announce explicitly on iOS.
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(
        record.description ? `${record.title}. ${record.description}` : record.title,
      );
    }
  }, [record.title, record.description]);

  return (
    <Toast
      testID={record.id}
      title={record.title}
      description={record.description}
      variant={record.variant}
      dismissLabel={dismissLabel}
      onDismiss={dismiss}
      onHoverIn={() => pause('hover')}
      onHoverOut={() => resume('hover')}
      onPressIn={() => pause('press')}
      onPressOut={() => resume('press')}
      onFocus={() => pause('focus')}
      onBlur={() => resume('focus')}
    />
  );
}

export const toasterVariants = tv({
  base: 'absolute z-50 items-center gap-2 px-4 web:fixed',
  variants: {
    placement: {
      top: 'top-0 flex-col-reverse pt-4',
      bottom: 'bottom-0 pb-4',
    },
  },
  defaultVariants: { placement: 'bottom' },
});

export interface ToasterProps {
  /** Screen edge the stack sits on. Default `bottom`. */
  placement?: 'top' | 'bottom';
  /** Most toasts shown at once; a newer one dismisses the oldest. Default 3. */
  limit?: number;
  /** Accessible name of each close button (localize it). */
  dismissLabel?: string;
  /** Accessible name of the live region (localize it). */
  label?: string;
  className?: string;
}

/**
 * Renders the toasts queued with `toast()`. Mount it once near the app root;
 * on native, inside <SafeAreaProvider> so it clears the notch and the home
 * indicator. The container is a polite live region (`role="status"`), so
 * screen readers announce new toasts without moving focus.
 */
export function Toaster({
  placement = 'bottom',
  limit = 3,
  dismissLabel = 'Dismiss notification',
  label = 'Notifications',
  className,
}: ToasterProps) {
  const queue = useSyncExternalStore(subscribeToasts, getToasts, getServerToasts);
  const insets = useSafeAreaInsets();
  const overflow = Math.max(0, queue.length - limit);
  const visible = queue.slice(overflow);

  // Toasts pushed out by `limit` never mount, so their dismiss clock never
  // runs: drop them, or they would resurface once the newer ones close.
  useEffect(() => {
    for (const record of queue.slice(0, overflow)) toast.dismiss(record.id);
  }, [queue, overflow]);

  return (
    <View
      role="status"
      aria-live="polite"
      aria-label={label}
      className={toasterVariants({ placement, className })}
      style={{
        pointerEvents: 'box-none',
        left: insets.left,
        right: insets.right,
        ...(placement === 'top' ? { top: insets.top } : { bottom: insets.bottom }),
      }}
    >
      {visible.map((record) => (
        <TimedToast key={record.id} record={record} dismissLabel={dismissLabel} />
      ))}
    </View>
  );
}
