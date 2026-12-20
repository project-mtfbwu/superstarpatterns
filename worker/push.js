// Block-start notifications by Web Push, ported from seouk26's worker/push.ts.
// Encryption: RFC 8291 (aes128gcm, RFC 8188). Sender identity: VAPID, RFC 8292 (ES256 JWT). WebCrypto only.
// Unlike seouk26 there is no end-to-end encryption here, so the server keeps each block's title and text.
export const b64u = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const cat = (...ps) => { const o = new Uint8Array(ps.reduce((s, p) => s + p.length, 0)); let i = 0; for (const p of ps) { o.set(p, i); i += p.length; } return o; };
const te = new TextEncoder();
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
const jwkFrom = (pub, d) => ({ kty: 'EC', crv: 'P-256', x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ...(d ? { d: b64u(d) } : {}), ext: true });

export async function encryptPush(plain, uaPublic, authSecret, fixed) {
  let asPub, asKey;
  if (fixed) { asPub = fixed.asPublic; asKey = await crypto.subtle.importKey('jwk', jwkFrom(fixed.asPublic, fixed.asPrivate), { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']); }
  else { const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']); asPub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)); asKey = kp.privateKey; }
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asKey, 256));
  const ikm = await hkdf(authSecret, ecdh, cat(te.encode('WebPush: info\0'), uaPublic, asPub), 32);
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(plain, new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPub.length]), asPub, ct);
}

export async function vapidAuth(endpoint, env) {
  const pub = unb64u(env.VAPID_PUBLIC);
  const key = await crypto.subtle.importKey('jwk', jwkFrom(pub, unb64u(env.VAPID_PRIVATE)), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(`${head}.${claims}`)));
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`;
}

async function send(env, sub, payload) {
  const body = await encryptPush(te.encode(JSON.stringify(payload)), unb64u(sub.p256dh), unb64u(sub.auth));
  const res = await fetch(sub.endpoint, { method: 'POST', body, headers: { Authorization: await vapidAuth(sub.endpoint, env), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '900', Urgency: 'high' } });
  if (res.status === 404 || res.status === 410) return false;
  if (!res.ok) console.warn('push failed', res.status);
  return true;
}
export async function sendToUser(env, email, payload) {
  const { results } = await env.DB.prepare('SELECT * FROM push_subs WHERE email = ?').bind(email).all();
  let sent = 0;
  for (const s of results) {
    try { if (await send(env, s, payload)) sent++; else await env.DB.prepare('DELETE FROM push_subs WHERE id = ?').bind(s.id).run(); }
    catch (e) { console.warn('push error', String(e)); }
  }
  return sent;
}

export function localMinute(tz, now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).formatToParts(now).map(x => [x.type, x.value]));
  return Number(p.hour) * 60 + Number(p.minute);
}
export const validTz = tz => { if (typeof tz !== 'string' || tz.length > 64) return false; try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; } };

/** Cron, every minute: push each block that starts now in its owner's time zone. */
export async function runReminders(env, now = new Date()) {
  const { results: zones } = await env.DB.prepare('SELECT DISTINCT tz FROM push_times').all();
  let sent = 0;
  for (const { tz } of zones) {
    if (!validTz(tz)) continue;
    const { results } = await env.DB.prepare('SELECT * FROM push_times WHERE tz = ? AND minute = ?').bind(tz, localMinute(tz, now)).all();
    for (const r of results) sent += await sendToUser(env, r.email, { title: r.title, body: r.body, url: r.url, tag: r.rid });
  }
  return sent;
}

async function subId(endpoint) { return b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(endpoint)))).slice(0, 32); }

/** /api/push/* for a signed-in email. Returns a Response, or null when the path isn't a push route. */
export async function pushApi(req, env, path, email, json) {
  if (path === '/api/push/key') return json({ key: env.VAPID_PUBLIC || null });
  if (path === '/api/push/sub' && req.method === 'POST') {
    const b = await req.json().catch(() => null);
    if (!b?.endpoint || !/^https:\/\//.test(b.endpoint) || b.endpoint.length > 1024 || !b.p256dh || !b.auth) return json({ error: 'bad subscription' }, 400);
    if (unb64u(b.p256dh).length !== 65 || unb64u(b.auth).length !== 16) return json({ error: 'bad keys' }, 400);
    await env.DB.prepare('INSERT INTO push_subs (id, email, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET email = excluded.email, p256dh = excluded.p256dh, auth = excluded.auth')
      .bind(await subId(b.endpoint), email, b.endpoint, b.p256dh, b.auth, Date.now()).run();
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM push_subs WHERE email = ?').bind(email).first();
    return json({ ok: true, devices: n.n });
  }
  if (path === '/api/push/unsub' && req.method === 'POST') {
    const b = await req.json().catch(() => null);
    if (!b?.endpoint) return json({ error: 'endpoint required' }, 400);
    await env.DB.prepare('DELETE FROM push_subs WHERE id = ? AND email = ?').bind(await subId(b.endpoint), email).run();
    return json({ ok: true });
  }
  if (path === '/api/push/times' && req.method === 'PUT') {
    const b = await req.json().catch(() => null);
    const okItem = i => /^[a-z0-9-]{1,24}$/.test(i.rid) && Number.isInteger(i.minute) && i.minute >= 0 && i.minute < 1440 && typeof i.title === 'string' && typeof i.body === 'string' && /^\/[#\w/-]*$/.test(i.url || '/');
    if (!b || !validTz(b.tz) || !Array.isArray(b.items) || b.items.length > 40 || !b.items.every(okItem)) return json({ error: 'bad schedule' }, 400);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM push_times WHERE email = ?').bind(email),
      ...b.items.map(i => env.DB.prepare('INSERT INTO push_times (email, rid, minute, tz, title, body, url) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(email, i.rid, i.minute, b.tz, i.title.slice(0, 80), i.body.slice(0, 200), i.url || '/')),
    ]);
    return json({ ok: true, count: b.items.length });
  }
  if (path === '/api/push/test' && req.method === 'POST') return json({ sent: await sendToUser(env, email, { title: 'Superstar Patterns', body: 'Notifications work. You’ll hear from me when a block starts.', url: '/', tag: 'test' }) });
  return null;
}
