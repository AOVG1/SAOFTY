// Service worker: todo se guarda en caché para funcionar sin conexión
const VERSION = 'gymlog-5347bade9e';
const FILES = ['./', './index.html', './app.js', './styles.css', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)));
});
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok) { const c = await caches.open(VERSION); c.put(req, res.clone()); }
      return res;
    } catch (err) {
      if (req.mode === 'navigate') { const idx = await caches.match('./index.html'); if (idx) return idx; }
      throw err;
    }
  })());
});

// ---- Notificaciones push (aviso de fin de descanso) ----
function readNotice() {
  return new Promise((resolve) => {
    const r = indexedDB.open('gymlog');
    r.onerror = () => resolve(null);
    r.onsuccess = () => {
      try {
        const db = r.result;
        if (!db.objectStoreNames.contains('kv')) { resolve(null); return; }
        const g = db.transaction('kv', 'readonly').objectStore('kv').get('restNotice');
        g.onsuccess = () => resolve(g.result ? g.result.v : null);
        g.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    };
  });
}
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    const n = await readNotice();
    let title = 'Descanso completado', body = 'Es hora de la siguiente serie';
    if (n && Date.now() - n.dueAt < 15 * 60 * 1000) { title = n.title || title; body = n.body || body; }
    await self.registration.showNotification(title, { body, icon: './icon-192.png', badge: './icon-192.png', tag: 'rest', renotify: true });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow('./#/workout');
  })());
});
