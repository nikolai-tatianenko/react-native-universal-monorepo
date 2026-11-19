import type { ComponentProps } from 'react';
import { View } from '../../lib/primitives';
import { TextClassContext } from '../../lib/text-class-context';
import { cn } from '../../lib/cn';
import { Heading, type HeadingProps } from '../heading/Heading';
import { Text, type TextProps } from '../text/Text';

type ViewProps = ComponentProps<typeof View>;

export function Card({ className, ...props }: ViewProps) {
  return (
    <TextClassContext.Provider value="text-card-foreground">
      <View
        className={cn('rounded-xl border border-border bg-card shadow-sm', className)}
        {...props}
      />
    </TextClassContext.Provider>
  );
}

export function CardHeader({ className, ...props }: ViewProps) {
  return <View className={cn('gap-1.5 p-6', className)} {...props} />;
}

export function CardTitle({ level = 3, className, ...props }: HeadingProps) {
  return <Heading level={level} className={cn('text-xl leading-none', className)} {...props} />;
}

export function CardDescription({ className, ...props }: TextProps) {
  return <Text className={cn('text-sm text-muted-foreground', className)} {...props} />;
}

export function CardContent({ className, ...props }: ViewProps) {
  return <View className={cn('px-6 pb-6', className)} {...props} />;
}

export function CardFooter({ className, ...props }: ViewProps) {
  return <View className={cn('flex-row items-center gap-2 px-6 pb-6', className)} {...props} />;
}
