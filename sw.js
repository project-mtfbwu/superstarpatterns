// Offline shell: app files are cached; YouTube and fonts load from the network.
const CACHE = 'ssp-v1.8.0';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'share.js', 'manifest.webmanifest', 'data/library.json', 'data/activate.json', 'data/genres.json', 'icons/icon.svg', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/cdn-cgi/')) return; // sign-in and profile: never cached
  // network first so edits show up, cache as fallback for offline
  // Share links (?s=…) are served from the cached page and not stored one by one.
  const shared = url.search.length > 0;
  e.respondWith(fetch(e.request).then(r => { if (r.ok && !shared) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: shared })));
});
// Block-start notifications: the server sends { title, body, url, tag } when a block begins.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Superstar Patterns', { body: d.body || '', tag: d.tag || 'block', data: { url: d.url || '/' }, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => new URL(x.url).origin === self.location.origin);
    if (c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
