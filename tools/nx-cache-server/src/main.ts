import { resolve } from 'node:path';
import { createCacheServer } from './server.ts';

const list = (value: string | undefined) =>
  (value ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

const port = Number(process.env.PORT ?? 3333);
const storageDir = resolve(process.env.NX_CACHE_STORAGE_DIR ?? '.nx/self-hosted-cache');
const readTokens = list(process.env.NX_CACHE_READ_TOKENS);
const writeTokens = list(process.env.NX_CACHE_WRITE_TOKENS);

if (readTokens.length + writeTokens.length === 0) {
  console.error('Set NX_CACHE_READ_TOKENS and/or NX_CACHE_WRITE_TOKENS (comma separated).');
  process.exit(1);
}

createCacheServer({ storageDir, readTokens, writeTokens, log: (m) => console.log(m) }).listen(
  port,
  () => console.log(`Nx cache server listening on :${port}, storing in ${storageDir}`),
);
