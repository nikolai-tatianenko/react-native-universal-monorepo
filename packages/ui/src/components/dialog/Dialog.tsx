import {
  createContext,
  useContext,
  useEffect,
  useId,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { Modal, Platform } from 'react-native';
import { tv } from 'tailwind-variants';
import { cn } from '../../lib/cn';
import { View } from '../../lib/primitives';
import { TextClassContext } from '../../lib/text-class-context';
import { useControllableState } from '../../lib/use-controllable-state';
import { Button, type ButtonProps } from '../button/Button';
import { Heading, type HeadingProps } from '../heading/Heading';
import { Text, type TextProps } from '../text/Text';

interface DialogContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  titleId: string;
  descriptionId: string;
  /** True while a <DialogDescription> is mounted, so `aria-describedby` never dangles. */
  described: boolean;
  setDescribed: (described: boolean) => void;
}

const DialogContext = createContext<DialogContextValue | null>(null);

function useDialog(component: string): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error(`<${component}> must be rendered inside <Dialog>.`);
  return ctx;
}

export const dialogVariants = tv({
  slots: {
    overlay: 'absolute inset-0 bg-black/60',
    positioner: 'flex-1 items-center justify-center p-4',
    panel: 'w-full max-w-lg gap-4 rounded-xl border border-border bg-card p-6 shadow-lg',
  },
});

export interface DialogProps {
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
}

/**
 * Modal dialog. Compose it from <DialogTrigger>, <DialogContent>,
 * <DialogTitle>, <DialogDescription> and <DialogClose>.
 *
 * Built on React Native's <Modal>, which react-native-web renders as
 * `role="dialog"` + `aria-modal` in a portal, traps Tab focus inside, closes
 * on Escape and gives focus back to the element that opened it. On native the
 * Android back button closes it.
 */
export function Dialog({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  children,
}: DialogProps) {
  const [open, setOpen] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const [described, setDescribed] = useState(false);
  const id = useId();
  return (
    <DialogContext.Provider
      value={{
        open,
        setOpen,
        titleId: `${id}-title`,
        descriptionId: `${id}-description`,
        described,
        setDescribed,
      }}
    >
      {children}
    </DialogContext.Provider>
  );
}

/** A <Button> that opens the dialog. */
export function DialogTrigger({ onPress, ...props }: ButtonProps) {
  const { setOpen } = useDialog('DialogTrigger');
  return (
    <Button
      aria-haspopup="dialog"
      onPress={(event) => {
        onPress?.(event);
        setOpen(true);
      }}
      {...props}
    />
  );
}

/** A <Button> that closes the dialog (Cancel, Done, ...). */
export function DialogClose({ onPress, variant = 'outline', ...props }: ButtonProps) {
  const { setOpen } = useDialog('DialogClose');
  return (
    <Button
      variant={variant}
      onPress={(event) => {
        onPress?.(event);
        setOpen(false);
      }}
      {...props}
    />
  );
}

export type DialogContentProps = ComponentProps<typeof View> & {
  /** Close when the dimmed backdrop is tapped. Default true. */
  dismissOnBackdrop?: boolean;
};

/** The modal surface. Renders nothing while the dialog is closed. */
export function DialogContent({
  dismissOnBackdrop = true,
  className,
  children,
  ...props
}: DialogContentProps) {
  const { open, setOpen, titleId, descriptionId, described } = useDialog('DialogContent');
  const styles = dialogVariants();
  const close = () => setOpen(false);

  return (
    <Modal
      visible={open}
      transparent
      // react-native-web only activates the focus trap and Escape handling
      // after the open animation ends; skip the animation there.
      animationType={Platform.OS === 'web' ? 'none' : 'fade'}
      statusBarTranslucent
      onRequestClose={close}
      aria-labelledby={titleId}
      aria-describedby={described ? descriptionId : undefined}
    >
      <View className={styles.positioner()}>
        {/* A plain view, not a Pressable, so it never becomes a focus stop in the trap. */}
        <View
          className={styles.overlay()}
          testID="dialog-overlay"
          onStartShouldSetResponder={() => dismissOnBackdrop}
          onResponderRelease={close}
        />
        <TextClassContext.Provider value="text-card-foreground">
          <View accessibilityViewIsModal className={styles.panel({ className })} {...props}>
            {children}
          </View>
        </TextClassContext.Provider>
      </View>
    </Modal>
  );
}

export function DialogHeader({ className, ...props }: ComponentProps<typeof View>) {
  return <View className={cn('gap-1.5', className)} {...props} />;
}

export function DialogFooter({ className, ...props }: ComponentProps<typeof View>) {
  return <View className={cn('flex-row flex-wrap justify-end gap-2', className)} {...props} />;
}

/** Names the dialog (`aria-labelledby`). Every dialog needs one. */
export function DialogTitle({ level = 2, className, ...props }: HeadingProps) {
  const { titleId } = useDialog('DialogTitle');
  return (
    <Heading
      id={titleId}
      level={level}
      className={cn('text-lg leading-none font-semibold', className)}
      {...props}
    />
  );
}

/** Describes the dialog (`aria-describedby`). */
export function DialogDescription({ className, ...props }: TextProps) {
  const { descriptionId, setDescribed } = useDialog('DialogDescription');
  useEffect(() => {
    setDescribed(true);
    return () => setDescribed(false);
  }, [setDescribed]);
  return (
    <Text
      id={descriptionId}
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}
