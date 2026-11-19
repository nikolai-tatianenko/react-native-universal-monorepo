import type { HashResult } from './types';

const now = () =>
  typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();

/** Time a hash implementation and label the result. */
export async function timed(
  implementation: string,
  run: () => string | Promise<string>,
): Promise<HashResult> {
  const start = now();
  const hash = await run();
  return { hash, implementation, durationMs: now() - start };
}
