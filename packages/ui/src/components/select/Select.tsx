import { useEffect, useId, useRef, useState, type ComponentProps } from 'react';
import {
  Modal,
  Platform,
  useWindowDimensions,
  type HostInstance,
  type KeyDownEvent,
} from 'react-native';
import { tv } from 'tailwind-variants';
import { Pressable, RNText, ScrollView, View } from '../../lib/primitives';
import { useControllableState } from '../../lib/use-controllable-state';
import { hostRef, keyOf, nativeOnly, webAria } from '../../lib/web-a11y';

export const selectVariants = tv({
  slots: {
    trigger: [
      'h-11 w-full flex-row items-center justify-between gap-2 rounded-md border border-input bg-background px-3',
      'web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring',
    ],
    value: 'flex-1 text-base text-foreground',
    chevron: 'text-sm text-muted-foreground',
    backdrop: 'absolute inset-0',
    list: 'absolute max-h-64 rounded-md border border-border bg-card py-1 shadow-md',
    option: [
      'min-h-11 flex-row items-center justify-between px-3',
      'web:outline-none web:hover:bg-muted web:focus-visible:bg-muted',
    ],
    optionLabel: 'text-base text-card-foreground',
    check: 'text-sm text-primary',
  },
  variants: {
    placeholder: { true: { value: 'text-muted-foreground' } },
    invalid: { true: { trigger: 'border-danger web:focus-visible:ring-danger' } },
    disabled: { true: { trigger: 'opacity-50 web:cursor-not-allowed' } },
  },
});

/** One choice of a Select. */
export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export type SelectProps = Omit<ComponentProps<typeof Pressable>, 'children' | 'onPress'> & {
  /** The choices, in display order. */
  options: readonly SelectOption[];
  /** Controlled selected value (`null` for none). */
  value?: string | null;
  /** Initial value when uncontrolled. */
  defaultValue?: string | null;
  /** Called with the newly selected value. */
  onValueChange?: (value: string) => void;
  /** Text shown while nothing is selected. */
  placeholder?: string;
  /** Marks the field invalid (red border, `aria-invalid`). */
  invalid?: boolean;
  disabled?: boolean;
  /** Classes for the popup list. */
  listClassName?: string;
};

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const OPTION_HEIGHT = 44;
const LIST_MAX_HEIGHT = 256;
const GAP = 4;

/** Index of the next enabled option from `from` in `step` direction, wrapping around. */
function nextEnabled(options: readonly SelectOption[], from: number, step: 1 | -1): number {
  const count = options.length;
  for (let i = 1; i <= count; i += 1) {
    const index = (((from + step * i) % count) + count) % count;
    if (!options[index]?.disabled) return index;
  }
  return from;
}

/**
 * Single-choice select: a trigger (`role="combobox"` on web) that opens a popup
 * `role="listbox"` of `role="option"` items, rendered in a transparent Modal so
 * it floats above everything on every platform.
 *
 * Keyboard (web): Enter, Space, ArrowDown or ArrowUp open it; in the list the
 * arrows, Home and End move between enabled options, a letter jumps to the next
 * option starting with it, Enter or Space selects, Escape or Tab closes, and
 * focus returns to the trigger. Name it with `aria-label` or `aria-labelledby`
 * (e.g. a `Label` with `nativeID`).
 */
export function Select({
  options,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  placeholder = 'Select…',
  invalid,
  disabled,
  className,
  listClassName,
  onKeyDown,
  ...props
}: SelectProps) {
  const [value, setValue] = useControllableState<string | null>({
    value: valueProp,
    defaultValue,
    onChange: (next) => {
      if (next !== null) onValueChange?.(next);
    },
  });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [anchor, setAnchor] = useState<Rect>({ x: 0, y: 0, width: 0, height: 0 });
  const screen = useWindowDimensions();
  const listId = useId();
  const triggerRef = useRef<HostInstance | null>(null);
  const optionRefs = useRef<(HostInstance | null)[]>([]);
  const restoreFocus = useRef(false);

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = options[selectedIndex];
  const styles = selectVariants({
    placeholder: selected === undefined,
    invalid: Boolean(invalid),
    disabled: Boolean(disabled),
  });

  const openList = (start?: number) => {
    if (disabled || options.length === 0) return;
    const fallback = selectedIndex >= 0 ? selectedIndex : nextEnabled(options, -1, 1);
    setActive(start ?? fallback);
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height });
    });
    setOpen(true);
  };

  const close = () => {
    restoreFocus.current = true;
    setOpen(false);
  };

  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    setValue(option.value);
    close();
  };

  // Roving focus: the active option holds DOM focus while the list is open.
  useEffect(() => {
    if (open && Platform.OS === 'web') optionRefs.current[active]?.focus();
  }, [open, active]);

  // Back to the trigger once the Modal has unmounted and released its focus trap
  // (react-native-web would otherwise restore whatever was focused when it opened).
  const onDismiss = () => {
    if (Platform.OS !== 'web' || !restoreFocus.current) return;
    restoreFocus.current = false;
    triggerRef.current?.focus();
  };

  const onTriggerKeyDown = (event: KeyDownEvent) => {
    onKeyDown?.(event);
    const key = keyOf(event);
    if (disabled || open) return;
    if (key === ' ' || key === 'ArrowDown') {
      event.preventDefault();
      openList();
    } else if (key === 'ArrowUp') {
      event.preventDefault();
      openList(selectedIndex >= 0 ? selectedIndex : nextEnabled(options, 0, -1));
    }
  };

  const typeahead = (letter: string) => {
    const count = options.length;
    for (let i = 1; i <= count; i += 1) {
      const index = (active + i) % count;
      const option = options[index];
      if (option && !option.disabled && option.label.toLowerCase().startsWith(letter)) {
        setActive(index);
        return;
      }
    }
  };

  const onListKeyDown = (event: KeyDownEvent) => {
    const key = keyOf(event);
    const moves: Partial<Record<string, () => number>> = {
      ArrowDown: () => nextEnabled(options, active, 1),
      ArrowUp: () => nextEnabled(options, active, -1),
      Home: () => nextEnabled(options, -1, 1),
      End: () => nextEnabled(options, options.length, -1),
    };
    const move = moves[key];
    if (move) {
      event.preventDefault();
      setActive(move());
    } else if (key === ' ') {
      event.preventDefault();
      choose(active);
    } else if (key === 'Tab') {
      event.preventDefault();
      close();
    } else if (key.length === 1 && /\S/.test(key)) {
      typeahead(key.toLowerCase());
    }
  };

  // Open below the trigger, or above it when there is not enough room.
  const listHeight = Math.min(LIST_MAX_HEIGHT, options.length * OPTION_HEIGHT + 8);
  const below = anchor.y + anchor.height + GAP;
  const above = anchor.y - GAP - listHeight;
  const position = {
    top: below + listHeight > screen.height && above >= 0 ? above : below,
    left: anchor.x,
    width: anchor.width,
  };

  return (
    <>
      <Pressable
        ref={hostRef((node) => {
          triggerRef.current = node;
        })}
        role="button"
        aria-expanded={open}
        aria-disabled={disabled}
        disabled={disabled}
        onPress={() => {
          openList();
        }}
        onKeyDown={onTriggerKeyDown}
        className={styles.trigger({ className })}
        {...webAria({
          role: 'combobox',
          'aria-haspopup': 'listbox',
          'aria-controls': open ? listId : undefined,
          'aria-invalid': invalid ? true : undefined,
        })}
        // On iOS/Android the consumer's aria-label replaces the text inside, so the choice is
        // handed over as the value; the web reads it from the combobox content.
        {...nativeOnly({ accessibilityValue: { text: selected?.label ?? placeholder } })}
        {...props}
      >
        <RNText numberOfLines={1} className={styles.value()}>
          {selected?.label ?? placeholder}
        </RNText>
        <RNText aria-hidden className={styles.chevron()}>
          ▾
        </RNText>
      </Pressable>
      <Modal
        transparent
        visible={open}
        animationType="none"
        statusBarTranslucent
        onRequestClose={close}
        onDismiss={onDismiss}
      >
        <Pressable
          accessible={false}
          focusable={false}
          className={styles.backdrop()}
          onPress={close}
          testID="select-backdrop"
        />
        <View
          nativeID={listId}
          role="list"
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          onKeyDown={onListKeyDown}
          className={styles.list({ className: listClassName })}
          style={position}
          {...webAria({ role: 'listbox' })}
        >
          <ScrollView>
            {options.map((option, index) => {
              const isSelected = index === selectedIndex;
              return (
                <Pressable
                  key={option.value}
                  ref={hostRef((node) => {
                    optionRefs.current[index] = node;
                  })}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={option.disabled}
                  disabled={option.disabled}
                  tabIndex={index === active ? 0 : -1}
                  onPress={() => {
                    choose(index);
                  }}
                  onHoverIn={() => {
                    if (!option.disabled) setActive(index);
                  }}
                  className={styles.option({
                    className: option.disabled ? 'opacity-50' : undefined,
                  })}
                >
                  <RNText className={styles.optionLabel()}>{option.label}</RNText>
                  {isSelected ? (
                    <RNText aria-hidden className={styles.check()}>
                      ✓
                    </RNText>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
