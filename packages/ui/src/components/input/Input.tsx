import type { ComponentProps } from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import { RNTextInput } from '../../lib/primitives';

export const inputVariants = tv({
  base: [
    'h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground',
    'placeholder:text-muted-foreground',
    'web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring',
  ],
  variants: {
    invalid: { true: 'border-danger web:focus-visible:ring-danger' },
    disabled: { true: 'opacity-50 web:cursor-not-allowed' },
  },
});

export type InputProps = ComponentProps<typeof RNTextInput> &
  Omit<VariantProps<typeof inputVariants>, 'disabled'> & {
    disabled?: boolean;
  };

export function Input({ className, invalid, disabled, editable, ...props }: InputProps) {
  const inactive = Boolean(disabled) || editable === false;
  return (
    <RNTextInput
      editable={!inactive}
      aria-disabled={inactive}
      aria-invalid={invalid ? true : undefined}
      className={inputVariants({ invalid, disabled: inactive, className })}
      {...props}
    />
  );
}
