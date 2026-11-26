/**
 * Module-level toast queue. `toast()` can be called from anywhere (event
 * handlers, effects, non-React code); every mounted <Toaster /> subscribes
 * through `useSyncExternalStore`.
 */

export type ToastVariant = 'default' | 'success' | 'danger';

export interface ToastOptions {
  /** Main line, read by screen readers through the live region. */
  title: string;
  /** Optional secondary line. */
  description?: string;
  variant?: ToastVariant;
  /** Milliseconds before auto-dismiss. `Infinity` keeps it until dismissed. Default 5000. */
  duration?: number;
  /** Reuse an id to replace an existing toast instead of stacking a new one. */
  id?: string;
}

export interface ToastRecord {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  duration: number;
}

export const DEFAULT_TOAST_DURATION = 5000;

type Listener = () => void;

let toasts: readonly ToastRecord[] = [];
let counter = 0;
const listeners = new Set<Listener>();

function emit(next: readonly ToastRecord[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

export function subscribeToasts(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getToasts(): readonly ToastRecord[] {
  return toasts;
}

const EMPTY: readonly ToastRecord[] = [];

/** Server snapshot: nothing is queued during SSR. */
export function getServerToasts(): readonly ToastRecord[] {
  return EMPTY;
}

function show(input: string | ToastOptions, variant?: ToastVariant): string {
  const options = typeof input === 'string' ? { title: input } : input;
  counter += 1;
  const record: ToastRecord = {
    id: options.id ?? `toast-${String(counter)}`,
    title: options.title,
    description: options.description,
    variant: variant ?? options.variant ?? 'default',
    duration: options.duration ?? DEFAULT_TOAST_DURATION,
  };
  const exists = toasts.some((t) => t.id === record.id);
  emit(exists ? toasts.map((t) => (t.id === record.id ? record : t)) : [...toasts, record]);
  return record.id;
}

type VariantShortcut = (input: string | Omit<ToastOptions, 'variant'>) => string;

export interface ToastApi {
  /** Show a toast; returns its id. */
  (input: string | ToastOptions): string;
  success: VariantShortcut;
  danger: VariantShortcut;
  /** Dismiss one toast, or every toast when no id is given. */
  dismiss: (id?: string) => void;
}

/**
 * Imperative API: `toast('Saved')`, `toast.success({ title, description })`,
 * `toast.dismiss(id)`. Rendered by whichever <Toaster /> is mounted.
 */
export const toast: ToastApi = Object.assign((input: string | ToastOptions) => show(input), {
  success: (input: string | Omit<ToastOptions, 'variant'>) => show(input, 'success'),
  danger: (input: string | Omit<ToastOptions, 'variant'>) => show(input, 'danger'),
  dismiss: (id?: string) => {
    emit(id === undefined ? [] : toasts.filter((t) => t.id !== id));
  },
});
