import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.mjs';

const TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
]);

async function builtUi() {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  const root = await realpath(dist).catch(() => null);
  if (!root) throw new Error('Build the showcase first with npm run build.');
  await readFile(resolve(root, 'index.html')).catch(() => {
    throw new Error('Build the showcase first with npm run build.');
  });

  return async function serveStatic(response, pathname, method) {
    let path;
    try {
      path = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
    } catch {
      return false;
    }
    const segments = path.slice(1).split('/');
    if (segments.some(segment => !segment || segment.startsWith('.') || /[\\:\0]/.test(segment))) return false;
    const isBuildAsset = /^\/assets\/[^/]+$/.test(path);
    const isLogo = path === '/assets/aistudio/image_b3b44c78.png';
    if (path !== '/index.html' && !isBuildAsset && !isLogo) return false;
    const mime = TYPES.get(extname(path).toLowerCase());
    if (!mime) return false;

    const file = await realpath(resolve(root, ...segments)).catch(() => null);
    if (!file || !file.startsWith(root + sep)) return false;
    const body = await readFile(file).catch(() => null);
    if (!body) return false;
    response.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': body.length,
      'Cache-Control': mime.startsWith('text/html') ? 'no-cache' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
    });
    response.end(method === 'HEAD' ? undefined : body);
    return true;
  };
}

export async function createShowcase() {
  return createApp({
    showcase: true,
    appUrl: 'http://localhost:3002/',
    serveStatic: await builtUi(),
  });
}

export async function createCourseDemo(appUrl, redirectOrigin) {
  if (redirectOrigin) {
    const target = new URL(redirectOrigin);
    if (target.protocol !== 'https:' || target.href !== target.origin + '/' || target.origin === new URL(appUrl).origin) {
      throw new Error('The demo redirect must point to a different HTTPS site.');
    }
    const server = createServer((request, response) => {
      const headers = { 'Cache-Control': 'no-store' };
      if (request.url === '/api/health') {
        response.writeHead(200, { ...headers, 'Content-Type': 'application/json' }).end('{"ok":true}');
      } else if (request.method === 'GET' || request.method === 'HEAD') {
        const location = new URL(request.url?.startsWith('/') ? '.' + request.url : '/', target);
        response.writeHead(302, { ...headers, Location: location.href }).end();
      } else {
        response.writeHead(409, { ...headers, 'Content-Type': 'application/json' }).end(JSON.stringify({
          error: `Spartan Vibe has moved. Open ${target.origin} and try again.`,
        }));
      }
    });
    return { server, close: () => new Promise(resolve => server.close(resolve)) };
  }
  const serveStatic = await builtUi();
  const dataDir = await mkdtemp(join(tmpdir(), 'spartan-vibe-course-'));
  try {
    const app = await createApp({ dataDir, appUrl, moderatorIds: [], courseDemo: true, emailVerification: false, serveStatic });
    return {
      ...app,
      async close() {
        await app.close();
        await rm(dataDir, { recursive: true, force: true });
      },
    };
  } catch (error) {
    await rm(dataDir, { recursive: true, force: true });
    throw error;
  }
}
