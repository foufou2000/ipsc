// Offline copy of the site: the encrypted pages are kept on the device and opened without network.
// VERSION is rewritten at each release, which makes every device refresh its whole copy.
const VERSION = '2027-01-02-a87ec9f2';
const CACHE = 'ipsc-' + VERSION, FONTS = 'ipsc-fonts';
const PAGES = ['index.html', 'infographie.html', 'cibles.html', 'simulateur.html', 'patterning.html'];
const FILES = [...PAGES, 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const WAIT = 3000; // on a weak network, give up after 3 s and open the copy

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((k) => Promise.all(k.filter((n) => n.startsWith('ipsc-') && n !== CACHE && n !== FONTS).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

// Fresh version first; the copy when there is no network, or too little of it
async function fresh(key) {
  const cache = await caches.open(CACHE), copy = await cache.match(key);
  const net = fetch(key, { cache: 'no-cache' }).then(async (r) => {
    if (!r.ok) throw new Error('status ' + r.status);
    await cache.put(key, r.clone());
    return r;
  });
  if (!copy) return net;
  net.catch(() => {});
  return Promise.race([net.catch(() => copy), new Promise((ok) => setTimeout(() => ok(copy), WAIT))]);
}
async function font(req) {
  const cache = await caches.open(FONTS), copy = await cache.match(req);
  if (copy) return copy;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') cache.put(req, r.clone());
  return r;
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url), root = new URL('./', self.location).pathname;
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') return e.respondWith(font(e.request));
  if (url.origin !== self.location.origin || !url.pathname.startsWith(root)) return;
  const name = url.pathname.slice(root.length) || 'index.html';
  if (FILES.includes(name)) e.respondWith(fresh(new URL(name, self.location).href));
});
