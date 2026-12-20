// Superstar Patterns Worker: serves the embedded static site and a small signed-in API.
// Sign-in is Cloudflare Access (pattern from seouk26): an Access app guards /api/* only, so the
// app and share links stay public. Every /api request carries Access's signed JWT, checked here.
import { ASSETS } from '../.wrangler/assets.gen.js';
import { pushApi, runReminders } from './push.js';

const TEAM = 'https://mtfbwu.cloudflareaccess.com';
const AUD = '7c2eafa15028567465e4cd769e4b1a40184a8722d131fea34bc247eac3b57e15';
const MAX_STATE = 2_000_000; // bytes

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));

let certs = { at: 0, keys: [] };
async function accessEmail(req) {
  const jwt = req.headers.get('cf-access-jwt-assertion');
  if (!jwt) return null;
  const [h, p, sig] = jwt.split('.');
  if (!sig) return null;
  const head = JSON.parse(new TextDecoder().decode(b64u(h))), claims = JSON.parse(new TextDecoder().decode(b64u(p)));
  if (Date.now() - certs.at > 3600_000) certs = { at: Date.now(), keys: (await (await fetch(TEAM + '/cdn-cgi/access/certs')).json()).keys };
  const jwk = certs.keys.find(k => k.kid === head.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(sig), new TextEncoder().encode(h + '.' + p));
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!ok || !aud.includes(AUD) || claims.iss !== TEAM || claims.exp * 1000 < Date.now()) return null;
  return String(claims.email || '').toLowerCase() || null;
}

async function api(req, env, path) {
  const email = await accessEmail(req);
  if (!email) return json({ error: 'signed out' }, 401);
  const db = env.DB;
  await db.prepare('INSERT OR IGNORE INTO profiles (email, created_at) VALUES (?, ?)').bind(email, Date.now()).run();
  if (path === '/api/login') return Response.redirect(new URL('/?signedin=1', req.url).toString(), 302);
  if (path === '/api/me' && req.method === 'GET') {
    const r = await db.prepare('SELECT email, name, created_at, data_at FROM profiles WHERE email = ?').bind(email).first();
    return json({ email: r.email, name: r.name, joined: r.created_at, syncedAt: r.data_at });
  }
  if (path === '/api/me' && req.method === 'PUT') {
    const { name } = await req.json();
    await db.prepare('UPDATE profiles SET name = ? WHERE email = ?').bind(String(name || '').trim().slice(0, 60), email).run();
    return json({ ok: true });
  }
  if (path === '/api/state' && req.method === 'GET') {
    const r = await db.prepare('SELECT data, data_at FROM profiles WHERE email = ?').bind(email).first();
    return json({ data: r.data ? JSON.parse(r.data) : null, at: r.data_at });
  }
  if (path === '/api/state' && req.method === 'PUT') {
    const text = await req.text();
    if (text.length > MAX_STATE) return json({ error: 'too large' }, 413);
    const { data, at } = JSON.parse(text);
    if (!data || typeof data !== 'object' || !data.days || !Number.isFinite(at)) return json({ error: 'bad state' }, 400);
    // last writer wins, by the device's change time; an older copy never replaces a newer one
    const r = await db.prepare('UPDATE profiles SET data = ?, data_at = ? WHERE email = ? AND data_at <= ?').bind(JSON.stringify(data), at, email, at).run();
    if (!r.meta.changes) { const cur = await db.prepare('SELECT data, data_at FROM profiles WHERE email = ?').bind(email).first(); return json({ conflict: true, data: JSON.parse(cur.data), at: cur.data_at }, 409); }
    return json({ ok: true, at });
  }
  if (path.startsWith('/api/push/')) { const r = await pushApi(req, env, path, email, json); if (r) return r; }
  return json({ error: 'not found' }, 404);
}

export default {
  async scheduled(event, env, ctx) { if (env.VAPID_PRIVATE) ctx.waitUntil(runReminders(env, new Date(event.scheduledTime)).then(n => { if (n) console.log('block pushes sent', n); })); },
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path.startsWith('/api/')) { try { return await api(req, env, path); } catch (e) { return json({ error: 'server error' }, 500); } }
    const a = ASSETS[path];
    if (!a) return new Response('Not found', { status: 404 });
    return new Response(Uint8Array.from(atob(a.b64), c => c.charCodeAt(0)), { headers: { 'content-type': a.type,
      'cache-control': path === '/' || path.endsWith('.html') || path === '/sw.js' ? 'no-cache' : 'public, max-age=300', 'x-content-type-options': 'nosniff' } });
  }
};
