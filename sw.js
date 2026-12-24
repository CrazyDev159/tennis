/* Opens the newest version whenever there is internet, and the saved copy when there is none or it is slow. */
const C = 'tennis-4', FILES = ['./', 'app.js', 'style.css', 'look.css', 'fx.js', 'eve.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('tennis-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), own = u.origin === location.origin;
  if (r.method !== 'GET' || !(own || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith(caches.open(C).then(async c => {
    const k = r.mode === 'navigate' ? './' : r, hit = await c.match(k);
    if (hit && !own) return hit;
    const net = (own ? fetch(u.origin + u.pathname, { cache: 'no-cache' }) : fetch(r)).then(x => { if (x.ok || x.type === 'opaque') c.put(k, x.clone()); return x; });
    if (!hit) return net;
    e.waitUntil(net.catch(() => {}));
    return Promise.race([net.then(x => x.ok ? x : hit).catch(() => hit), new Promise(s => setTimeout(() => s(hit), 3000))]);
  }));
});
