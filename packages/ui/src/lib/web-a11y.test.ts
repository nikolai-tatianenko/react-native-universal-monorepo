import { Platform } from 'react-native';
import { afterEach, describe, expect, it } from 'vitest';
import { nativeOnly, webAria } from './web-a11y';

const platform = Platform as { OS: string };
const os = platform.OS;
afterEach(() => {
  platform.OS = os;
});

describe('platform-only accessibility props', () => {
  it.each(['ios', 'android'])('%s gets the native props and none of the web ones', (target) => {
    platform.OS = target;
    expect(nativeOnly({ accessibilityValue: { text: 'Cherry' } })).toEqual({
      accessibilityValue: { text: 'Cherry' },
    });
    expect(webAria({ role: 'combobox' })).toEqual({});
  });

  it('web gets the web props and none of the native ones', () => {
    platform.OS = 'web';
    expect(nativeOnly({ accessibilityValue: { text: 'Cherry' } })).toEqual({});
    expect(webAria({ role: 'combobox', 'aria-controls': undefined })).toEqual({ role: 'combobox' });
  });
});
