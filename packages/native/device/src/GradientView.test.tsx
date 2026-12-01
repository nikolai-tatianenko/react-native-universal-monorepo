import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ available: true }));
vi.mock('react-native', () => ({ View: 'View' }));
vi.mock('expo', () => ({ requireNativeView: () => 'UdsGradientNative' }));
vi.mock('./available', () => ({
  get isAvailable() {
    return native.available;
  },
}));

type Props = Record<string, unknown>;

async function render(available: boolean, props: Props): Promise<ReactElement<Props>> {
  native.available = available;
  vi.resetModules();
  const { GradientView } = await import('./GradientView');
  return GradientView({ colors: ['#4f46e5', '#0ea5e9'], ...props }) as ReactElement<Props>;
}

describe('GradientView (native wrapper)', () => {
  beforeEach(() => {
    native.available = true;
  });

  it('maps style.borderRadius to the native cornerRadius prop', async () => {
    const element = await render(true, { style: { height: 96, borderRadius: 16 } });
    expect(element.type).toBe('UdsGradientNative');
    expect(element.props.cornerRadius).toBe(16);
  });

  it('prefers an explicit cornerRadius', async () => {
    const element = await render(true, { cornerRadius: 24, style: { borderRadius: 16 } });
    expect(element.props.cornerRadius).toBe(24);
  });

  it('sends no cornerRadius when there is none', async () => {
    const element = await render(true, { style: { height: 96 } });
    expect(element.props.cornerRadius).toBeUndefined();
  });

  it('rounds the solid fallback View when the module is not linked', async () => {
    const element = await render(false, { cornerRadius: 12 });
    expect(element.type).toBe('View');
    expect(element.props.style).toEqual([
      { backgroundColor: '#4f46e5' },
      undefined,
      { borderRadius: 12 },
    ]);
  });
});

describe('GradientView (web)', () => {
  it('renders the radius as CSS border-radius and clips children', async () => {
    const { GradientView } = await import('./GradientView.web');
    const element = GradientView({
      colors: ['#4f46e5', '#0ea5e9'],
      angle: 135,
      style: { borderRadius: 16 },
    }) as ReactElement<Props>;
    expect(element.props.style).toEqual([
      { backgroundImage: 'linear-gradient(225deg, #4f46e5, #0ea5e9)' },
      { borderRadius: 16 },
      { borderRadius: 16, overflow: 'hidden' },
    ]);
  });
});
