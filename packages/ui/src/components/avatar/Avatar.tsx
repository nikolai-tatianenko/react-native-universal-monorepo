import { useState, type ComponentProps } from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import { Image, RNText, View } from '../../lib/primitives';

export const avatarVariants = tv({
  slots: {
    base: 'items-center justify-center overflow-hidden rounded-full bg-muted',
    image: 'h-full w-full',
    fallback: 'font-medium text-muted-foreground',
  },
  variants: {
    size: {
      sm: { base: 'h-8 w-8', fallback: 'text-xs' },
      md: { base: 'h-10 w-10', fallback: 'text-sm' },
      lg: { base: 'h-14 w-14', fallback: 'text-lg' },
    },
  },
  defaultVariants: { size: 'md' },
});

export type AvatarProps = ComponentProps<typeof View> &
  VariantProps<typeof avatarVariants> & {
    /** Image URL. Falls back to initials if missing or it fails to load. */
    src?: string;
    /** Person or entity name, used for initials and the accessible label. */
    name: string;
  };

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

export function Avatar({ src, name, size, className, ...props }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const styles = avatarVariants({ size });
  const showImage = Boolean(src) && !failed;

  return (
    <View role="img" aria-label={name} className={styles.base({ className })} {...props}>
      {showImage ? (
        <Image
          source={{ uri: src }}
          className={styles.image()}
          onError={() => setFailed(true)}
          aria-hidden
        />
      ) : (
        <RNText className={styles.fallback()} aria-hidden>
          {initials(name)}
        </RNText>
      )}
    </View>
  );
}
