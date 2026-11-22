import { Box, measureElement, type DOMElement } from 'ink';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import type { MouseInput, MouseSource } from '../core/mouse.ts';

export interface Point {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Handlers {
  onPress?: ((point: Point) => void) | undefined;
  /** Receives positions relative to the element, also outside its bounds. */
  onDrag?: ((point: Point) => void) | undefined;
  onWheel?: ((direction: 1 | -1) => void) | undefined;
}

interface Region {
  id: string;
  layer: number;
  node: () => DOMElement | null;
  handlers: () => Handlers;
}

interface Pointer {
  hovered: string | undefined;
  register: (region: Region) => () => void;
}

const PointerContext = createContext<Pointer | undefined>(undefined);
const LayerContext = createContext(0);

/** Everything inside takes the mouse away from what is underneath (dialogs). */
export function PointerLayer({ children }: { children: ReactNode }) {
  return <LayerContext value={useContext(LayerContext) + 1}>{children}</LayerContext>;
}

/** Turns terminal mouse reports into presses, drags, wheel and hover on boxes. */
export function PointerProvider({
  source,
  children,
}: {
  source: MouseSource;
  children: ReactNode;
}) {
  const [regions] = useState(() => new Set<Region>());
  const [hovered, setHovered] = useState<string>();
  const captured = useRef<Region>(undefined);

  useEffect(() => {
    const locate = (region: Region, { x, y }: MouseInput) => {
      const node = region.node();
      if (!node) return undefined;
      const box = measureElement(node);
      const point = { x: x - box.x, y: y - box.y, width: box.width, height: box.height };
      const inside = point.x >= 0 && point.y >= 0 && point.x < box.width && point.y < box.height;
      return { region, point, inside };
    };

    return source((event) => {
      if (event.type === 'drag' && captured.current) {
        const hit = locate(captured.current, event);
        if (hit) captured.current.handlers().onDrag?.(hit.point);
        return;
      }
      if (event.type === 'up') {
        captured.current = undefined;
        return;
      }

      const top = Math.max(0, ...[...regions].map((region) => region.layer));
      // The smallest box under the pointer is the most specific one.
      const hits = [...regions]
        .filter((region) => region.layer === top)
        .map((region) => locate(region, event))
        .filter((hit) => hit?.inside)
        .flatMap((hit) => (hit ? [hit] : []))
        .sort((a, b) => a.point.width * a.point.height - b.point.width * b.point.height);

      if (event.type === 'wheelUp' || event.type === 'wheelDown') {
        const target = hits.find((hit) => hit.region.handlers().onWheel);
        target?.region.handlers().onWheel?.(event.type === 'wheelUp' ? -1 : 1);
        return;
      }
      const target = hits.find((hit) => {
        const { onPress, onDrag } = hit.region.handlers();
        return onPress ?? onDrag;
      });
      setHovered(target?.region.id);
      if (event.type !== 'down' || !target) return;
      const { onPress, onDrag } = target.region.handlers();
      if (onDrag) captured.current = target.region;
      (onPress ?? onDrag)?.(target.point);
    });
  }, [source, regions]);

  const value = useMemo<Pointer>(
    () => ({
      hovered,
      register(region) {
        regions.add(region);
        return () => {
          regions.delete(region);
        };
      },
    }),
    [hovered, regions],
  );
  return <PointerContext value={value}>{children}</PointerContext>;
}

export interface PressableProps
  extends Omit<ComponentProps<typeof Box>, 'ref' | 'children'>, Handlers {
  /** Stable identifier; the terminal counterpart of `data-test-id`. */
  id: string;
  children?: ReactNode | ((hovered: boolean) => ReactNode);
}

/** A box that reacts to the mouse. */
export function Pressable({ id, onPress, onDrag, onWheel, children, ...box }: PressableProps) {
  const pointer = useContext(PointerContext);
  if (!pointer) throw new Error('Pressable needs a PointerProvider');
  const layer = useContext(LayerContext);
  const ref = useRef<DOMElement>(null);
  const handlers = useRef<Handlers>({});
  useEffect(() => {
    handlers.current = { onPress, onDrag, onWheel };
  });

  const { register } = pointer;
  useEffect(
    () => register({ id, layer, node: () => ref.current, handlers: () => handlers.current }),
    [register, id, layer],
  );

  return (
    <Box ref={ref} {...box}>
      {typeof children === 'function' ? children(pointer.hovered === id) : children}
    </Box>
  );
}
