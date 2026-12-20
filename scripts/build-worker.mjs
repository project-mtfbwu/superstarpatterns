// Bakes the static site into one Worker script (pattern from seouk26 scripts/embed-assets.mjs):
// the Workers Static Assets upload can't authenticate from sandboxes, an embedded script can.
// Writes .wrangler/site-worker.js; wrangler.jsonc points `main` at it. Run by `npm run deploy`.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { extname } from 'node:path';
const FILES = ['index.html', 'styles.css', 'app.js', 'sw.js', 'manifest.webmanifest', 'data/library.json', 'data/activate.json', 'data/genres.json', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const assets = Object.fromEntries(FILES.map(f => ['/' + f, { type: TYPES[extname(f)], b64: readFileSync(f).toString('base64') }]));
assets['/'] = assets['/index.html'];
const worker = `const A = ${JSON.stringify(assets)};
const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
export default { fetch(req) {
  const p = new URL(req.url).pathname, a = A[p];
  if (!a) return new Response('Not found', { status: 404 });
  return new Response(bytes(a.b64), { headers: { 'content-type': a.type, 'cache-control': p === '/' || p.endsWith('.html') || p === '/sw.js' ? 'no-cache' : 'public, max-age=300', 'x-content-type-options': 'nosniff' } });
} };
`;
mkdirSync('.wrangler', { recursive: true });
writeFileSync('.wrangler/site-worker.js', worker);
console.log('embedded', FILES.length, 'files');
