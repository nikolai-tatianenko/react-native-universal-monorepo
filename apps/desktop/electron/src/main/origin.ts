import { pathToFileURL } from 'node:url';

/** Where the app's own renderer is served from. */
export interface RendererLocation {
  /** `ELECTRON_RENDERER_URL` in development (unpackaged), otherwise undefined. */
  devServer?: string;
  /** Absolute path of the packaged renderer `index.html`. */
  rendererFile: string;
}

/**
 * Returns a predicate that accepts only URLs of the app's own renderer: the
 * dev server's origin in development, or exactly the packaged `index.html`
 * (any query or hash) otherwise. Everything else — remote pages, other
 * `file://` paths, `about:blank`, a missing frame — is rejected, so a page
 * the window was navigated to can never reach the secret-bearing IPC.
 *
 * @param location - The renderer's dev server URL or packaged file.
 */
export function createRendererCheck({ devServer, rendererFile }: RendererLocation) {
  const devOrigin = devServer ? new URL(devServer).origin : undefined;
  const file = pathToFileURL(rendererFile);
  return (url: string | undefined | null): boolean => {
    if (!url) return false;
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return false;
    }
    if (devOrigin) return parsed.origin === devOrigin;
    return (
      parsed.protocol === 'file:' && parsed.host === file.host && parsed.pathname === file.pathname
    );
  };
}
