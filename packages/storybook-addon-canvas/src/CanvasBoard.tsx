import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useStorybookApi } from 'storybook/manager-api';
import {
  VIEWPORTS,
  fitTransform,
  groupStories,
  themesFor,
  zoomAt,
  type StoryIndex,
  type ThemeMode,
  type Transform,
} from './board-model';
import { StoryFrame } from './StoryFrame';

const ui = {
  root: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    background: '#f4f4f5',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  toolbar: {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
    flexWrap: 'wrap',
    padding: '8px 12px',
    borderBottom: '1px solid #e4e4e7',
    background: '#ffffff',
    fontSize: 12,
  },
  viewport: { position: 'relative', flex: 1, overflow: 'hidden', touchAction: 'none' },
  group: { display: 'flex', flexDirection: 'column', gap: 16 },
  groupTitle: { fontSize: 28, fontWeight: 700, color: '#18181b', margin: 0 },
  row: { display: 'flex', gap: 24, alignItems: 'flex-start' },
  card: {
    background: '#ffffff',
    borderRadius: 12,
    boxShadow: '0 1px 2px #0000000d, 0 4px 16px #00000014',
    overflow: 'hidden',
  },
  cardTitle: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 12,
    padding: '8px 12px',
    fontSize: 13,
    color: '#3f3f46',
    borderBottom: '1px solid #e4e4e7',
    cursor: 'pointer',
    background: 'none',
    width: '100%',
    border: 'none',
    textAlign: 'left',
  },
} satisfies Record<string, CSSProperties>;

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', gap: 2 }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => {
            onChange(o.value);
          }}
          style={{
            padding: '4px 10px',
            borderRadius: 6,
            border: '1px solid #e4e4e7',
            background: value === o.value ? '#18181b' : '#ffffff',
            color: value === o.value ? '#ffffff' : '#18181b',
            cursor: 'pointer',
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Every story on one pannable, zoomable board. */
export function CanvasBoard() {
  const api = useStorybookApi();
  const [index, setIndex] = useState<StoryIndex>();
  const [error, setError] = useState<string>();
  const [filter, setFilter] = useState('');
  const [theme, setTheme] = useState<ThemeMode>('both');
  const [viewportId, setViewportId] = useState('phone');
  const [interactive, setInteractive] = useState(false);
  const [transform, setTransform] = useState<Transform>({ x: 32, y: 32, scale: 0.75 });
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('./index.json')
      .then((res) => res.json() as Promise<StoryIndex>)
      .then((data) => {
        if (active) setIndex(data);
      })
      .catch((e: unknown) => {
        if (active) setError(String(e));
      });
    return () => {
      active = false;
    };
  }, []);

  const groups = useMemo(() => (index ? groupStories(index, filter) : []), [index, filter]);
  const width = VIEWPORTS.find((v) => v.id === viewportId)?.width ?? 390;
  const themes = themesFor(theme);
  const storyCount = groups.reduce((n, g) => n + g.stories.length, 0);

  const fit = useCallback(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;
    setTransform(
      fitTransform(
        { width: content.offsetWidth, height: content.offsetHeight },
        { width: viewport.clientWidth, height: viewport.clientHeight },
      ),
    );
  }, []);

  const zoomBy = useCallback((factor: number) => {
    const viewport = viewportRef.current;
    const cx = viewport ? viewport.clientWidth / 2 : 0;
    const cy = viewport ? viewport.clientHeight / 2 : 0;
    setTransform((t) => zoomAt(t, factor, cx, cy));
  }, []);

  // Wheel: pan; Ctrl/⌘ + wheel (or pinch): zoom around the cursor.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return undefined;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) {
        const factor = Math.exp(-event.deltaY * 0.01);
        setTransform((t) => zoomAt(t, factor, event.clientX - rect.left, event.clientY - rect.top));
      } else {
        setTransform((t) => ({ ...t, x: t.x - event.deltaX, y: t.y - event.deltaY }));
      }
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      viewport.removeEventListener('wheel', onWheel);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === '+' || event.key === '=') zoomBy(1.2);
      else if (event.key === '-') zoomBy(1 / 1.2);
      else if (event.key === '0') setTransform((t) => ({ ...t, scale: 1 }));
      else if (event.key.toLowerCase() === 'f') fit();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [fit, zoomBy]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (interactive && event.target !== event.currentTarget) return;
    drag.current = { x: event.clientX, y: event.clientY };
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    drag.current = { x: event.clientX, y: event.clientY };
    setTransform((t) => ({ ...t, x: t.x + dx, y: t.y + dy }));
  };
  const onPointerUp = () => {
    drag.current = null;
    setDragging(false);
  };

  return (
    <div style={ui.root} data-testid="canvas-board">
      <div style={ui.toolbar}>
        <input
          aria-label="Filter stories"
          placeholder="Filter…"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
          }}
          style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #e4e4e7', width: 160 }}
        />
        <Segmented
          label="Theme"
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
            { value: 'both', label: 'Both' },
          ]}
        />
        <Segmented
          label="Viewport"
          value={viewportId}
          onChange={setViewportId}
          options={VIEWPORTS.map((v) => ({ value: v.id, label: `${v.label} ${String(v.width)}` }))}
        />
        <button
          type="button"
          onClick={() => {
            zoomBy(1 / 1.2);
          }}
          aria-label="Zoom out"
        >
          −
        </button>
        <span aria-live="polite" style={{ minWidth: 44, textAlign: 'center' }}>
          {Math.round(transform.scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => {
            zoomBy(1.2);
          }}
          aria-label="Zoom in"
        >
          +
        </button>
        <button type="button" onClick={fit}>
          Fit
        </button>
        <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          <input
            type="checkbox"
            checked={interactive}
            onChange={(e) => {
              setInteractive(e.target.checked);
            }}
          />
          Interact
        </label>
        <span style={{ marginLeft: 'auto', color: '#71717a' }} data-testid="canvas-count">
          {storyCount} stories × {themes.length} theme{themes.length > 1 ? 's' : ''}
        </span>
      </div>

      <div
        ref={viewportRef}
        style={{ ...ui.viewport, cursor: dragging ? 'grabbing' : 'grab' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {error ? (
          <p style={{ padding: 24, color: '#dc2626' }}>Could not load index.json: {error}</p>
        ) : null}
        <div
          ref={contentRef}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transformOrigin: '0 0',
            transform: `translate(${String(transform.x)}px, ${String(transform.y)}px) scale(${String(transform.scale)})`,
            display: 'flex',
            flexDirection: 'column',
            gap: 64,
          }}
        >
          {groups.map((group) => (
            <section key={group.title} style={ui.group} aria-label={group.title}>
              <h2 style={ui.groupTitle}>{group.title}</h2>
              <div style={ui.row}>
                {group.stories.map((story) =>
                  themes.map((t) => (
                    <figure key={`${story.id}-${t}`} style={{ ...ui.card, margin: 0 }}>
                      <button
                        type="button"
                        style={ui.cardTitle}
                        onClick={() => {
                          api.selectStory(story.id);
                        }}
                        title="Open story"
                      >
                        <span>{story.name}</span>
                        <span style={{ color: '#a1a1aa' }}>{t}</span>
                      </button>
                      <StoryFrame id={story.id} theme={t} width={width} interactive={interactive} />
                    </figure>
                  )),
                )}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
