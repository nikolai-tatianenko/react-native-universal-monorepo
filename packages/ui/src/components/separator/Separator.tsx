import type { ComponentProps } from 'react';
import { View } from '../../lib/primitives';
import { cn } from '../../lib/cn';

export type SeparatorProps = ComponentProps<typeof View> & {
  orientation?: 'horizontal' | 'vertical';
  /** Purely visual separators are hidden from assistive technology. */
  decorative?: boolean;
};

export function Separator({
  orientation = 'horizontal',
  decorative = true,
  className,
  ...props
}: SeparatorProps) {
  const a11y = decorative
    ? { 'aria-hidden': true }
    : ({ role: 'separator', 'aria-orientation': orientation } as object);
  return (
    <View
      {...a11y}
      className={cn(
        'shrink-0 bg-border',
        orientation === 'horizontal' ? 'h-px w-full' : 'w-px self-stretch',
        className,
      )}
      {...props}
    />
  );
}
