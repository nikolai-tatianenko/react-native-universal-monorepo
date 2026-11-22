// Minimal static file server for built artifacts (Storybook, Expo web export).
// usage: node serve-static.mjs <dir> <port> [--spa]
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream';

const [dir = '.', port = '8000', mode] = process.argv.slice(2);
const root = resolve(dir);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

/** Undefined when the path is missing or vanishes while the build is being replaced. */
function statOf(path) {
  try {
    return statSync(path);
  } catch {
    return undefined;
  }
}

createServer((req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end('bad request');
    return;
  }
  if (path.includes('\0')) {
    res.writeHead(400).end('bad request');
    return;
  }
  let file = normalize(join(root, path));
  // With the separator, so that a sibling like `dist-native` is not "inside" `dist`.
  if (file !== root && !file.startsWith(root.endsWith(sep) ? root : root + sep)) {
    res.writeHead(403).end();
    return;
  }
  if (statOf(file)?.isDirectory()) file = join(file, 'index.html');
  if (!statOf(file)?.isFile() && mode === '--spa') file = join(root, 'index.html');
  if (!statOf(file)?.isFile()) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  // Unlike pipe, this handles read errors and closes the file when the client goes away.
  pipeline(createReadStream(file), res, () => undefined);
}).listen(Number(port), '127.0.0.1');
