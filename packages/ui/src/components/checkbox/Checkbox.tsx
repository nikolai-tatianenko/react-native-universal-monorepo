import { useId, type ComponentProps, type ReactNode } from 'react';
import { tv } from 'tailwind-variants';
import { Pressable, RNText, View } from '../../lib/primitives';
import { useControllableState } from '../../lib/use-controllable-state';
import { onSpace } from '../../lib/web-a11y';

export const checkboxVariants = tv({
  slots: {
    root: [
      'min-h-11 flex-row items-center gap-3 self-start',
      'web:rounded-sm web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring web:focus-visible:ring-offset-2 web:focus-visible:ring-offset-background',
    ],
    box: 'h-5 w-5 items-center justify-center rounded-sm border',
    mark: 'text-xs leading-none font-bold text-primary-foreground',
    label: 'text-base text-foreground',
  },
  variants: {
    checked: {
      true: { box: 'border-primary bg-primary' },
      false: { box: 'border-input bg-background' },
    },
    invalid: { true: { box: 'border-danger' } },
    disabled: { true: { root: 'opacity-50 web:cursor-not-allowed' } },
  },
});

export type CheckboxProps = Omit<ComponentProps<typeof Pressable>, 'children' | 'onPress'> & {
  /** Controlled checked state. */
  checked?: boolean;
  /** Initial state when uncontrolled. */
  defaultChecked?: boolean;
  /** Called with the next state on every toggle. */
  onCheckedChange?: (checked: boolean) => void;
  /** Visible label; it also becomes the accessible name. Use `aria-label` without one. */
  label?: ReactNode;
  /** Marks the box as invalid (red border, `aria-invalid`). */
  invalid?: boolean;
  disabled?: boolean;
};

/**
 * Accessible checkbox (`role="checkbox"`), controlled or uncontrolled. The whole
 * row (box + label) is the press target; Space and Enter toggle it on web.
 */
export function Checkbox({
  checked: checkedProp,
  defaultChecked = false,
  onCheckedChange,
  label,
  invalid,
  disabled,
  className,
  onKeyDown,
  ...props
}: CheckboxProps) {
  const [checked, setChecked] = useControllableState({
    value: checkedProp,
    defaultValue: defaultChecked,
    onChange: onCheckedChange,
  });
  const labelId = useId();
  const styles = checkboxVariants({
    checked,
    invalid: Boolean(invalid),
    disabled: Boolean(disabled),
  });
  const toggle = () => setChecked(!checked);

  return (
    <Pressable
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled}
      aria-invalid={invalid ? true : undefined}
      aria-labelledby={label == null ? undefined : labelId}
      disabled={disabled}
      onPress={toggle}
      onKeyDown={(event) => {
        onSpace(toggle, disabled)(event);
        onKeyDown?.(event);
      }}
      className={styles.root({ className })}
      {...props}
    >
      <View className={styles.box()}>
        {checked ? (
          <RNText aria-hidden className={styles.mark()}>
            ✓
          </RNText>
        ) : null}
      </View>
      {label == null ? null : (
        <RNText nativeID={labelId} className={styles.label()}>
          {label}
        </RNText>
      )}
    </Pressable>
  );
}
