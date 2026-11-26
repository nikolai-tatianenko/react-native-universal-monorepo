import {
  Children,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
} from 'react';
import type { HostInstance, KeyDownEvent } from 'react-native';
import { tv } from 'tailwind-variants';
import { Pressable, View } from '../../lib/primitives';
import { TextClassContext } from '../../lib/text-class-context';
import { useControllableState } from '../../lib/use-controllable-state';
import { Text } from '../text/Text';

type TriggerNode = HostInstance;
/**
 * react-native-css types the Pressable ref as RN's `View` *component* (RN 0.88
 * declares View as a function), but at runtime it is the host instance.
 */
type PressableRef = ComponentRef<typeof Pressable>;
const toHostInstance = (ref: PressableRef) => ref as unknown as TriggerNode;

interface TriggerEntry {
  node: TriggerNode;
  disabled: boolean;
  /** Registration order: the order triggers were first rendered in. */
  order: number;
}

interface TabsContextValue {
  value: string;
  select: (value: string) => void;
  orientation: 'horizontal' | 'vertical';
  tabId: (value: string) => string;
  panelId: (value: string) => string;
  register: (value: string, entry: Omit<TriggerEntry, 'order'> | null) => void;
  /** Enabled triggers in order. */
  enabled: () => (TriggerEntry & { value: string })[];
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs(component: string): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error(`<${component}> must be rendered inside <Tabs>.`);
  return ctx;
}

export const tabsVariants = tv({
  slots: {
    list: 'self-start rounded-lg bg-muted p-1',
    trigger: [
      'items-center justify-center rounded-md px-3 py-1.5',
      'web:transition-colors web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring web:focus-visible:ring-offset-2 web:focus-visible:ring-offset-background',
    ],
    label: 'text-sm font-medium',
    content: 'mt-3 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring',
  },
  variants: {
    orientation: {
      horizontal: { list: 'flex-row items-center' },
      vertical: { list: 'flex-col items-stretch' },
    },
    selected: {
      true: { trigger: 'bg-background shadow-sm', label: 'text-foreground' },
      false: { trigger: 'bg-transparent', label: 'text-muted-foreground' },
    },
    disabled: { true: { trigger: 'opacity-50 web:cursor-not-allowed' } },
  },
  defaultVariants: { orientation: 'horizontal', selected: false },
});

export type TabsProps = ComponentProps<typeof View> & {
  /** Controlled selected tab. */
  value?: string;
  /** Initially selected tab when uncontrolled. */
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Arrow keys follow it: Left/Right when horizontal, Up/Down when vertical. */
  orientation?: 'horizontal' | 'vertical';
};

/**
 * Tabs (WAI-ARIA tabs pattern): <TabsList> of <TabsTrigger> plus one
 * <TabsContent> per value. On the web the list is one Tab stop; arrow keys,
 * Home and End move between tabs and select them.
 */
export function Tabs({
  value: valueProp,
  defaultValue = '',
  onValueChange,
  orientation = 'horizontal',
  ...props
}: TabsProps) {
  const [value, select] = useControllableState({
    value: valueProp,
    defaultValue,
    onChange: onValueChange,
  });
  const baseId = useId();
  const triggers = useRef(new Map<string, TriggerEntry>());
  const orderOf = useRef(new Map<string, number>());

  const register = useCallback<TabsContextValue['register']>((tab, entry) => {
    if (!entry) {
      triggers.current.delete(tab);
      return;
    }
    let order = orderOf.current.get(tab);
    if (order === undefined) {
      order = orderOf.current.size;
      orderOf.current.set(tab, order);
    }
    triggers.current.set(tab, { ...entry, order });
  }, []);

  const ctx = useMemo<TabsContextValue>(() => {
    const safe = (tab: string) => tab.replace(/\s+/g, '-');
    return {
      value,
      select,
      orientation,
      tabId: (tab) => `${baseId}-tab-${safe(tab)}`,
      panelId: (tab) => `${baseId}-panel-${safe(tab)}`,
      register,
      enabled: () =>
        [...triggers.current]
          .map(([tab, entry]) => ({ ...entry, value: tab }))
          .filter((entry) => !entry.disabled)
          .sort((a, b) => a.order - b.order),
    };
  }, [value, select, orientation, baseId, register]);

  return (
    <TabsContext.Provider value={ctx}>
      <View {...props} />
    </TabsContext.Provider>
  );
}

const NEXT_KEY = { horizontal: 'ArrowRight', vertical: 'ArrowDown' } as const;
const PREV_KEY = { horizontal: 'ArrowLeft', vertical: 'ArrowUp' } as const;

export type TabsListProps = ComponentProps<typeof View>;

/** `role="tablist"`. Handles arrow / Home / End keys on the web. */
export function TabsList({ className, onKeyDown, ...props }: TabsListProps) {
  const { value, select, orientation, enabled } = useTabs('TabsList');
  const styles = tabsVariants({ orientation });

  const handleKeyDown = (event: KeyDownEvent) => {
    onKeyDown?.(event);
    const { key } = event.nativeEvent;
    const tabs = enabled();
    if (tabs.length === 0) return;
    const current = tabs.findIndex((tab) => tab.value === value);
    let next: number;
    if (key === NEXT_KEY[orientation]) next = (current + 1) % tabs.length;
    else if (key === PREV_KEY[orientation]) next = (current - 1 + tabs.length) % tabs.length;
    else if (key === 'Home') next = 0;
    else if (key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    const target = tabs[next];
    if (!target) return;
    select(target.value);
    target.node.focus();
  };

  return (
    <View
      role="tablist"
      aria-orientation={orientation}
      className={styles.list({ className })}
      onKeyDown={handleKeyDown}
      {...props}
    />
  );
}

export type TabsTriggerProps = Omit<ComponentProps<typeof Pressable>, 'children' | 'disabled'> & {
  /** The tab this trigger selects. */
  value: string;
  disabled?: boolean;
  children?: ReactNode;
  /** Classes for the label text. */
  labelClassName?: string;
};

/** `role="tab"`. Only the selected tab is in the Tab order (roving tabindex). */
export function TabsTrigger({
  value,
  disabled = false,
  className,
  labelClassName,
  children,
  onPress,
  ...props
}: TabsTriggerProps) {
  const ctx = useTabs('TabsTrigger');
  const selected = ctx.value === value;
  const styles = tabsVariants({ selected, disabled });
  const { register } = ctx;

  const ref = useCallback(
    (node: PressableRef | null) => {
      register(value, node ? { node: toHostInstance(node), disabled } : null);
    },
    [register, value, disabled],
  );

  const content = Children.map(children, (child) =>
    isValidElement(child) ? child : <Text>{child}</Text>,
  );

  return (
    <TextClassContext.Provider value={styles.label({ className: labelClassName })}>
      <Pressable
        ref={ref}
        role="tab"
        id={ctx.tabId(value)}
        aria-selected={selected}
        // Only the selected tab's panel is mounted; never point at a missing id.
        aria-controls={selected ? ctx.panelId(value) : undefined}
        aria-disabled={disabled}
        disabled={disabled}
        tabIndex={selected ? 0 : -1}
        onPress={(event) => {
          onPress?.(event);
          ctx.select(value);
        }}
        className={styles.trigger({ className })}
        {...props}
      >
        {content}
      </Pressable>
    </TextClassContext.Provider>
  );
}

export type TabsContentProps = ComponentProps<typeof View> & {
  /** The tab this panel belongs to. Rendered only while that tab is selected. */
  value: string;
};

/** `role="tabpanel"`, labelled by its tab. */
export function TabsContent({ value, className, ...props }: TabsContentProps) {
  const ctx = useTabs('TabsContent');
  if (ctx.value !== value) return null;
  const styles = tabsVariants();
  return (
    <View
      role="tabpanel"
      id={ctx.panelId(value)}
      aria-labelledby={ctx.tabId(value)}
      tabIndex={0}
      className={styles.content({ className })}
      {...props}
    />
  );
}
