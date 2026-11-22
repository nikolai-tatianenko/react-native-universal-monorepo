/**
 * Minimal implementation of the Nx self-hosted remote cache HTTP protocol.
 *
 *   GET  /v1/cache/:hash  -> 200 (tar stream) | 404 | 401 | 403
 *   PUT  /v1/cache/:hash  -> 200 | 401 | 403 | 409 (already exists) | 413
 *
 * Security model (mitigates CVE-2025-36852 "CREEP" cache poisoning):
 *  - Separate read and write tokens. Give developers read-only tokens; only
 *    trusted CI on the default branch gets a write token.
 *  - Entries are immutable: a hash can be written once and never overwritten.
 *  - Writes are atomic (temp file + hard link): readers never see partial tars, and
 *    of several concurrent writers of one hash exactly one succeeds.
 */
import { createReadStream, createWriteStream } from 'node:fs';
import { link, mkdir, rm, stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';

export interface CacheServerOptions {
  /** Directory where cache artifacts are stored. */
  storageDir: string;
  /** Tokens that may only read. */
  readTokens: string[];
  /** Tokens that may read and write. */
  writeTokens: string[];
  /** Max accepted artifact size in bytes. */
  maxBodyBytes?: number;
  /** Optional logger. */
  log?: (message: string) => void;
}

type Access = 'none' | 'read' | 'write';

const HASH_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const ROUTE = /^\/v1\/cache\/([^/?#]+)$/;

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function resolveAccess(req: IncomingMessage, options: CacheServerOptions): Access {
  const header = req.headers.authorization ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match?.[1]) return 'none';
  const token = match[1].trim();
  if (options.writeTokens.some((t) => safeEqual(t, token))) return 'write';
  if (options.readTokens.some((t) => safeEqual(t, token))) return 'read';
  return 'none';
}

function send(res: ServerResponse, status: number, body = ''): void {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(body);
}

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

export function createCacheServer(options: CacheServerOptions): Server {
  const maxBodyBytes = options.maxBodyBytes ?? 2 * 1024 * 1024 * 1024;
  const log = options.log ?? (() => undefined);

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = req.url ?? '/';
    if (req.method === 'GET' && url === '/health') {
      send(res, 200, 'ok');
      return;
    }

    const route = ROUTE.exec(url);
    if (!route) {
      send(res, 404, 'Not found');
      return;
    }
    // Hashes never need escaping, so the raw segment is validated and nothing is decoded.
    const hash = route[1] ?? '';
    if (!HASH_PATTERN.test(hash)) {
      send(res, 400, 'Invalid hash');
      return;
    }

    const access = resolveAccess(req, options);
    if (access === 'none') {
      send(res, 401, 'Missing or invalid bearer token');
      return;
    }

    const file = join(options.storageDir, hash.slice(0, 2), hash);

    try {
      if (req.method === 'GET') {
        if (!(await exists(file))) {
          send(res, 404, 'The record was not found');
          return;
        }
        const { size } = await stat(file);
        res.writeHead(200, {
          'content-type': 'application/octet-stream',
          'content-length': String(size),
        });
        await pipeline(createReadStream(file), res);
        log(`GET ${hash} hit`);
        return;
      }

      if (req.method === 'PUT') {
        if (access !== 'write') {
          send(res, 403, 'Access forbidden (read-only token)');
          return;
        }
        const declared = Number(req.headers['content-length'] ?? NaN);
        if (Number.isFinite(declared) && declared > maxBodyBytes) {
          send(res, 413, 'Artifact too large');
          return;
        }
        if (await exists(file)) {
          send(res, 409, 'Cannot override an existing record');
          return;
        }

        await mkdir(join(options.storageDir, hash.slice(0, 2)), { recursive: true });
        const tmp = `${file}.${randomUUID()}.tmp`;
        let received = 0;
        req.on('data', (chunk: Buffer) => {
          received += chunk.length;
          if (received > maxBodyBytes) req.destroy(new Error('Artifact too large'));
        });
        try {
          await pipeline(req, createWriteStream(tmp, { flags: 'wx' }));
          // Unlike rename, link fails when the target exists: check and write are one step.
          await link(tmp, file);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
            send(res, 409, 'Cannot override an existing record');
            return;
          }
          throw error;
        } finally {
          await rm(tmp, { force: true });
        }
        log(`PUT ${hash} (${received} bytes)`);
        send(res, 200, 'Successfully uploaded the output');
        return;
      }

      send(res, 405, 'Method not allowed');
      return;
    } catch (error) {
      log(`ERROR ${req.method} ${hash}: ${(error as Error).message}`);
      if (!res.headersSent) send(res, 500, 'Internal error');
      else res.destroy();
    }
  }

  return createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      // One bad request must never take the server down.
      log(`ERROR unhandled: ${String(error)}`);
      if (!res.headersSent) send(res, 500, 'Internal error');
      else res.destroy();
    });
  });
}
