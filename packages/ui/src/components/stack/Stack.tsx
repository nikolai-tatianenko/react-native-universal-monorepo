import type { ComponentProps } from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import { View } from '../../lib/primitives';

export const stackVariants = tv({
  base: 'flex',
  variants: {
    direction: { column: 'flex-col', row: 'flex-row' },
    gap: {
      0: 'gap-0',
      1: 'gap-1',
      2: 'gap-2',
      3: 'gap-3',
      4: 'gap-4',
      6: 'gap-6',
      8: 'gap-8',
    },
    align: {
      start: 'items-start',
      center: 'items-center',
      end: 'items-end',
      stretch: 'items-stretch',
    },
    justify: {
      start: 'justify-start',
      center: 'justify-center',
      end: 'justify-end',
      between: 'justify-between',
    },
    wrap: { true: 'flex-wrap' },
  },
  defaultVariants: { direction: 'column', gap: 4 },
});

export type StackProps = ComponentProps<typeof View> & VariantProps<typeof stackVariants>;

/** Flex layout with token-based spacing. */
export function Stack({ direction, gap, align, justify, wrap, className, ...props }: StackProps) {
  return (
    <View
      className={stackVariants({ direction, gap, align, justify, wrap, className })}
      {...props}
    />
  );
}

export const VStack = (props: Omit<StackProps, 'direction'>) => (
  <Stack direction="column" {...props} />
);
export const HStack = (props: Omit<StackProps, 'direction'>) => (
  <Stack direction="row" align="center" {...props} />
);
