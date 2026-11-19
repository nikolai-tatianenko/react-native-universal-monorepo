import type { ComponentProps, ReactNode } from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import { View } from '../../lib/primitives';
import { TextClassContext } from '../../lib/text-class-context';
import { Text } from '../text/Text';

export const badgeVariants = tv({
  slots: {
    base: 'flex-row items-center self-start rounded-full border px-2.5 py-0.5',
    label: 'text-xs font-semibold',
  },
  variants: {
    variant: {
      primary: { base: 'border-transparent bg-primary', label: 'text-primary-foreground' },
      secondary: { base: 'border-transparent bg-secondary', label: 'text-secondary-foreground' },
      outline: { base: 'border-border bg-transparent', label: 'text-foreground' },
      success: { base: 'border-transparent bg-success', label: 'text-success-foreground' },
      warning: { base: 'border-transparent bg-warning', label: 'text-warning-foreground' },
      danger: { base: 'border-transparent bg-danger', label: 'text-danger-foreground' },
      info: { base: 'border-transparent bg-info', label: 'text-info-foreground' },
    },
  },
  defaultVariants: { variant: 'primary' },
});

export type BadgeProps = Omit<ComponentProps<typeof View>, 'children'> &
  VariantProps<typeof badgeVariants> & { children?: ReactNode };

export function Badge({ variant, className, children, ...props }: BadgeProps) {
  const styles = badgeVariants({ variant });
  return (
    <TextClassContext.Provider value={styles.label()}>
      <View className={styles.base({ className })} {...props}>
        {typeof children === 'string' || typeof children === 'number' ? (
          <Text>{children}</Text>
        ) : (
          children
        )}
      </View>
    </TextClassContext.Provider>
  );
}
