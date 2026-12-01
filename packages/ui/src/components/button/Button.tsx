import { Children, isValidElement, type ComponentProps, type ReactNode } from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import type { SemanticColor } from '@universal-ds/tokens';
import { Pressable } from '../../lib/primitives';
import { TextClassContext } from '../../lib/text-class-context';
import { Spinner } from '../spinner/Spinner';
import { Text } from '../text/Text';

export const buttonVariants = tv({
  slots: {
    base: [
      'flex-row items-center justify-center gap-2 rounded-md',
      'active:opacity-80 web:transition-opacity web:hover:opacity-90',
      'web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring web:focus-visible:ring-offset-2 web:focus-visible:ring-offset-background',
    ],
    label: 'font-medium',
  },
  variants: {
    variant: {
      primary: { base: 'bg-primary', label: 'text-primary-foreground' },
      secondary: { base: 'bg-secondary', label: 'text-secondary-foreground' },
      outline: { base: 'border border-input bg-background', label: 'text-foreground' },
      ghost: { base: 'bg-transparent', label: 'text-foreground' },
      danger: { base: 'bg-danger', label: 'text-danger-foreground' },
      link: { base: 'bg-transparent px-0', label: 'text-primary underline' },
    },
    size: {
      sm: { base: 'h-9 px-3', label: 'text-sm' },
      md: { base: 'h-11 px-4', label: 'text-base' },
      lg: { base: 'h-12 px-6', label: 'text-lg' },
      icon: { base: 'h-11 w-11 px-0' },
    },
    fullWidth: { true: { base: 'w-full' } },
    disabled: { true: { base: 'opacity-50 web:cursor-not-allowed web:hover:opacity-50' } },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});

type ButtonVariants = VariantProps<typeof buttonVariants>;

const spinnerTone: Record<NonNullable<ButtonVariants['variant']>, SemanticColor> = {
  primary: 'primary-foreground',
  secondary: 'secondary-foreground',
  outline: 'foreground',
  ghost: 'foreground',
  danger: 'danger-foreground',
  link: 'primary',
};

export type ButtonProps = Omit<ComponentProps<typeof Pressable>, 'children' | 'disabled'> &
  Omit<ButtonVariants, 'disabled'> & {
    children?: ReactNode;
    disabled?: boolean;
    /** Shows a spinner and blocks presses. */
    loading?: boolean;
    /** Classes for the label text. */
    labelClassName?: string;
  };

export function Button({
  variant = 'primary',
  size,
  fullWidth,
  disabled,
  loading,
  className,
  labelClassName,
  children,
  ...props
}: ButtonProps) {
  const inactive = disabled === true || loading === true;
  const styles = buttonVariants({ variant, size, fullWidth, disabled: inactive });
  const content = Children.map(children, (child) =>
    isValidElement(child) ? child : <Text>{child}</Text>,
  );

  return (
    <TextClassContext.Provider value={styles.label({ className: labelClassName })}>
      <Pressable
        role="button"
        aria-disabled={inactive}
        aria-busy={loading ? true : undefined}
        disabled={inactive}
        className={styles.base({ className })}
        {...props}
      >
        {loading ? <Spinner size="small" tone={spinnerTone[variant]} /> : null}
        {content}
      </Pressable>
    </TextClassContext.Provider>
  );
}
