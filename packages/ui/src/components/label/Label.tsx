import type { ComponentProps } from 'react';
import { RNText } from '../../lib/primitives';
import { cn } from '../../lib/cn';

export type LabelProps = ComponentProps<typeof RNText> & {
  /** Marks the associated field as required. */
  required?: boolean;
};

/** Form label. Pair with Input via `nativeID` + `aria-labelledby`. */
export function Label({ className, required, children, ...props }: LabelProps) {
  return (
    <RNText className={cn('text-sm font-medium text-foreground', className)} {...props}>
      {children}
      {required ? <RNText className="text-danger"> *</RNText> : null}
    </RNText>
  );
}
