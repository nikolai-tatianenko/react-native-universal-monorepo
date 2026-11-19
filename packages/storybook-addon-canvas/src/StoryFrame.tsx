import React, { useCallback, useEffect, useRef, useState } from 'react';
import { storyUrl } from './board-model';

interface StoryFrameProps {
  id: string;
  theme: 'light' | 'dark';
  width: number;
  interactive: boolean;
}

const MIN_HEIGHT = 120;
const MAX_HEIGHT = 2400;

/**
 * One live story. Same-origin iframe, so its content height is measured and
 * the frame grows to fit (no inner scrollbars on the board).
 */
export function StoryFrame({ id, theme, width, interactive }: StoryFrameProps) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(240);

  const measure = useCallback(() => {
    const doc = ref.current?.contentDocument;
    const root = doc?.getElementById('storybook-root') ?? doc?.body;
    if (!root) return;
    const next = Math.ceil(root.scrollHeight) + 32;
    setHeight(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, next)));
  }, []);

  useEffect(() => {
    const frame = ref.current;
    if (!frame) return undefined;
    let observer: ResizeObserver | undefined;
    const onLoad = () => {
      measure();
      const body = frame.contentDocument?.body;
      if (body && typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(measure);
        observer.observe(body);
      }
    };
    frame.addEventListener('load', onLoad);
    return () => {
      frame.removeEventListener('load', onLoad);
      observer?.disconnect();
    };
  }, [measure]);

  return (
    <iframe
      ref={ref}
      title={`${id} (${theme})`}
      src={storyUrl(id, theme)}
      loading="lazy"
      data-story-id={id}
      data-theme={theme}
      style={{
        width,
        height,
        border: 0,
        display: 'block',
        background: theme === 'dark' ? '#09090b' : '#ffffff',
        pointerEvents: interactive ? 'auto' : 'none',
      }}
    />
  );
}
