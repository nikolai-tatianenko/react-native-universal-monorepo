import { useId, useRef, type ComponentRef, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { tv } from 'tailwind-variants';
import { View, type RNTextInput } from '../../lib/primitives';
import { webAria } from '../../lib/web-a11y';
import { Input, type InputProps } from '../input/Input';
import { Label } from '../label/Label';
import { Text } from '../text/Text';

export const textFieldVariants = tv({
  slots: {
    root: 'w-full gap-1.5',
    message: 'text-sm',
  },
  variants: {
    invalid: {
      true: { message: 'text-danger' },
      false: { message: 'text-muted-foreground' },
    },
  },
});

export type TextFieldProps = Omit<InputProps, 'invalid' | 'ref'> & {
  /** Visible label, wired to the input as its accessible name. */
  label: ReactNode;
  /** Hint shown under the input; hidden while `error` is set. */
  helperText?: ReactNode;
  /** Error message; marks the input invalid and replaces the helper text. */
  error?: ReactNode;
  /** Adds the required marker and `aria-required`. */
  required?: boolean;
  /** Classes for the wrapper around label, input and message. */
  containerClassName?: string;
};

const asString = (node: ReactNode) => (typeof node === 'string' ? node : undefined);

/**
 * Labelled text field: Label + Input + helper or error text.
 *
 * Web: the input gets `aria-labelledby` (label), `aria-describedby` (message) and
 * `aria-invalid` while there is an error; the error region is `aria-live` so it
 * is announced when it appears. Pressing the label focuses the input.
 * Native: string label and message become the accessibility label and hint.
 */
export function TextField({
  label,
  helperText,
  error,
  required,
  containerClassName,
  ...inputProps
}: TextFieldProps) {
  const labelId = useId();
  const messageId = useId();
  const inputRef = useRef<ComponentRef<typeof RNTextInput>>(null);
  const invalid = error != null && error !== false;
  const message = invalid ? error : helperText;
  const hasMessage = message != null && message !== false;
  const styles = textFieldVariants({ invalid });

  const nativeA11y =
    Platform.OS === 'web'
      ? { 'aria-labelledby': labelId }
      : { 'aria-label': asString(label), accessibilityHint: asString(message) };

  return (
    <View className={styles.root({ className: containerClassName })}>
      <Label nativeID={labelId} required={required} onPress={() => inputRef.current?.focus()}>
        {label}
      </Label>
      <Input
        ref={inputRef}
        invalid={invalid}
        {...nativeA11y}
        {...webAria({
          'aria-describedby': hasMessage ? messageId : undefined,
          'aria-required': required ? true : undefined,
        })}
        {...inputProps}
      />
      {hasMessage ? (
        <Text nativeID={messageId} aria-live="polite" className={styles.message()}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}
