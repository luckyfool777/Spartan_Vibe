import { readFile, realpath } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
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

export async function createShowcase() {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  const root = await realpath(dist).catch(() => null);
  if (!root) throw new Error('Build the showcase first with npm run build.');
  await readFile(resolve(root, 'index.html')).catch(() => {
    throw new Error('Build the showcase first with npm run build.');
  });

  return createApp({
    showcase: true,
    // This configuration remains independent of local environment values.
    appUrl: 'http://localhost:3002/',
    async serveStatic(response, pathname, method) {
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
    },
  });
}
