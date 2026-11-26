import type { ComponentProps } from 'react';
import { tv } from 'tailwind-variants';
import { Pressable, View } from '../../lib/primitives';
import { useControllableState } from '../../lib/use-controllable-state';
import { onSpace } from '../../lib/web-a11y';

export const switchVariants = tv({
  slots: {
    track: [
      'h-7 w-12 flex-row items-center rounded-full px-0.5',
      'web:transition-colors web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring web:focus-visible:ring-offset-2 web:focus-visible:ring-offset-background',
    ],
    thumb: 'h-6 w-6 rounded-full bg-white shadow-md',
  },
  variants: {
    checked: {
      true: { track: 'justify-end bg-primary' },
      false: { track: 'justify-start bg-input' },
    },
    disabled: { true: { track: 'opacity-50 web:cursor-not-allowed' } },
  },
});

export type SwitchProps = Omit<ComponentProps<typeof Pressable>, 'children' | 'onPress'> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
};

/** Accessible toggle (`role="switch"`), controlled or uncontrolled. Space and Enter toggle it on web. */
export function Switch({
  checked: checkedProp,
  defaultChecked = false,
  onCheckedChange,
  disabled,
  className,
  onKeyDown,
  ...props
}: SwitchProps) {
  const [checked, setChecked] = useControllableState({
    value: checkedProp,
    defaultValue: defaultChecked,
    onChange: onCheckedChange,
  });
  const styles = switchVariants({ checked, disabled: Boolean(disabled) });

  return (
    <Pressable
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => setChecked(!checked)}
      onKeyDown={(event) => {
        onSpace(() => setChecked(!checked), disabled)(event);
        onKeyDown?.(event);
      }}
      className={styles.track({ className })}
      {...props}
    >
      <View className={styles.thumb()} />
    </Pressable>
  );
}
