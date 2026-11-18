import type { ComponentProps } from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import { RNText } from '../../lib/primitives';
import { useTextClass } from '../../lib/text-class-context';
import { cn } from '../../lib/cn';

export const textVariants = tv({
  base: 'text-base text-foreground',
  variants: {
    variant: {
      body: '',
      lead: 'text-xl text-muted-foreground',
      large: 'text-lg font-semibold',
      small: 'text-sm font-medium',
      muted: 'text-sm text-muted-foreground',
      code: 'rounded-sm bg-muted px-1 font-mono text-sm',
    },
  },
  defaultVariants: { variant: 'body' },
});

export type TextProps = ComponentProps<typeof RNText> & VariantProps<typeof textVariants>;

/** Body text. Inherits label classes from containers such as Button and Badge. */
export function Text({ className, variant, ...props }: TextProps) {
  const inherited = useTextClass();
  return <RNText className={cn(textVariants({ variant }), inherited, className)} {...props} />;
}
