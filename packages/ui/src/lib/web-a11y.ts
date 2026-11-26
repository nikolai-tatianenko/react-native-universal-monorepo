import { Platform, type HostInstance, type KeyDownEvent } from 'react-native';

/**
 * WAI-ARIA attributes react-native-web forwards to the DOM but React Native's
 * types do not declare (they have no native equivalent).
 */
export interface WebAriaProps {
  role?: 'listbox' | 'option' | 'combobox' | 'tooltip' | undefined;
  'aria-describedby'?: string | undefined;
  'aria-controls'?: string | undefined;
  'aria-haspopup'?: 'listbox' | undefined;
  'aria-invalid'?: boolean | undefined;
  'aria-required'?: boolean | undefined;
}

/**
 * Returns the given attributes on the web and nothing on native, typed so they
 * can be spread onto any primitive: `<View {...webAria({ role: 'listbox' })} />`.
 */
export function webAria(props: WebAriaProps): object {
  if (Platform.OS !== 'web') return {};
  return Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined));
}

/**
 * Props that only iOS and Android understand (e.g. `accessibilityValue`), dropped on the web where
 * they have no ARIA equivalent that the widget allows.
 */
export function nativeOnly<T extends object>(props: T): Partial<T> {
  return Platform.OS === 'web' ? {} : props;
}

/** The key of a keyboard event on web (react-native-web) or native (RN 0.81+ key events). */
export function keyOf(event: KeyDownEvent): string {
  return event.nativeEvent.key;
}

/**
 * `onKeyDown` handler that runs `action` on Space. react-native-web's Pressable
 * only presses on Space for `role="button"`, so toggles (switch, checkbox) need
 * this to follow the WAI-ARIA keyboard pattern. Enter keeps working as before.
 */
export function onSpace(action: () => void, disabled?: boolean | null) {
  return (event: KeyDownEvent) => {
    if (disabled || keyOf(event) !== ' ') return;
    event.preventDefault();
    action();
  };
}

/**
 * Callback ref for the react-native-css `View`/`Pressable` wrappers. Their types
 * declare the ref as the `View` component type, but the instance is a host
 * element (`HostInstance` on native, a DOM node behind react-native-web), which
 * is what `focus()` and `measureInWindow()` need.
 */
export function hostRef(set: (node: HostInstance | null) => void) {
  return (node: unknown) => {
    set(node as HostInstance | null);
  };
}
