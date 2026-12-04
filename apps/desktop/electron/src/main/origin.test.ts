import { describe, expect, it } from 'vitest';
import { pathToFileURL } from 'node:url';
import { createRendererCheck } from './origin';

const rendererFile = '/Applications/universal-ds.app/Contents/Resources/out/renderer/index.html';
const rendererUrl = pathToFileURL(rendererFile).href;

describe('createRendererCheck', () => {
  it('accepts only the packaged renderer index', () => {
    const isRenderer = createRendererCheck({ rendererFile });
    expect(isRenderer(rendererUrl)).toBe(true);
    expect(isRenderer(`${rendererUrl}#/settings`)).toBe(true);
    expect(isRenderer(`${rendererUrl}?q=1`)).toBe(true);
    for (const url of [
      'https://example.com/',
      pathToFileURL('/tmp/evil.html').href,
      pathToFileURL('/Applications/universal-ds.app/Contents/Resources/out/renderer/other.html')
        .href,
      'about:blank',
      'data:text/html,<script></script>',
      'not a url',
      '',
      undefined,
      null,
    ]) {
      expect(isRenderer(url), String(url)).toBe(false);
    }
  });

  it('accepts only the dev server origin in development', () => {
    const isRenderer = createRendererCheck({
      devServer: 'http://localhost:5173/',
      rendererFile,
    });
    expect(isRenderer('http://localhost:5173/')).toBe(true);
    expect(isRenderer('http://localhost:5173/index.html#x')).toBe(true);
    expect(isRenderer('http://localhost:5174/')).toBe(false);
    expect(isRenderer('http://127.0.0.1:5173/')).toBe(false);
    expect(isRenderer('https://localhost:5173/')).toBe(false);
    expect(isRenderer(rendererUrl)).toBe(false);
  });
});
