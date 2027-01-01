// Offline cache. A new version number in version.js makes the browser install this worker again.
importScripts('version.js');
const CACHE = 'palete-' + self.PALETE.version;
const FILES = ['./', 'index.html', 'style.css', 'version.js', 'manifest.webmanifest',
  'js/app.js', 'js/levels.js', 'js/pictures.js', 'js/sound.js', 'audio/music.mp3', 'audio/cheer.mp3', 'audio/lose.mp3',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'];

// Downloads everything first and only then writes, so a failed download never breaks the installed copy.
async function download() {
  const got = await Promise.all(FILES.map(async f => {
    const res = await fetch(f + '?v=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error(f + ' ' + res.status);
    return [f, res];
  }));
  const cache = await caches.open(CACHE);
  await Promise.all(got.map(([f, res]) => cache.put(f, res)));
}

self.addEventListener('install', e => e.waitUntil(download().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('palete-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});
self.addEventListener('message', e => {
  if (e.data !== 'redownload') return;
  e.waitUntil(download().then(() => e.ports[0].postMessage('ok'), () => e.ports[0].postMessage('failed')));
});
