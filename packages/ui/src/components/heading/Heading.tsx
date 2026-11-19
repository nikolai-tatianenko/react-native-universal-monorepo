import type { ComponentProps } from 'react';
import { tv } from 'tailwind-variants';
import { RNText } from '../../lib/primitives';
import { useTextClass } from '../../lib/text-class-context';
import { cn } from '../../lib/cn';

export const headingVariants = tv({
  base: 'font-bold tracking-tight text-foreground',
  variants: {
    level: {
      1: 'text-4xl',
      2: 'text-3xl',
      3: 'text-2xl font-semibold',
      4: 'text-xl font-semibold',
    },
  },
  defaultVariants: { level: 2 },
});

export type HeadingLevel = 1 | 2 | 3 | 4;

export type HeadingProps = ComponentProps<typeof RNText> & {
  /** Semantic level; also exposed to screen readers. */
  level?: HeadingLevel;
};

/** Accessible heading: `role="heading"` + `aria-level` on every platform. */
export function Heading({ level = 2, className, ...props }: HeadingProps) {
  const inherited = useTextClass();
  const a11y = { 'aria-level': level } as object;
  return (
    <RNText
      role="heading"
      {...a11y}
      className={cn(headingVariants({ level }), inherited, className)}
      {...props}
    />
  );
}
