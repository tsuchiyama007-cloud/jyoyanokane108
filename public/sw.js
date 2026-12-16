/**
 * Service Worker：一度開けば、電波がなくても起動できるようにする。
 * - ページ（HTML）：ネット優先。つながらないときは保存しておいたものを使う（更新がすぐ反映される）
 * - JS・画像など：保存したものを優先（ファイル名にハッシュが入っているので古くならない）
 * CACHE の名前と PRECACHE（効果音・JS などの一覧）は scripts/build-pwa.js がビルドごとに書き換える。
 * 効果音はゲーム開始まで読み込まれないので、最初に開いたときにまとめて保存しておく（オフラインでも音が出るように）。
 */
const CACHE = 'joya-108-dev';
const PRECACHE = [];
const BASE = new URL('./', self.location).pathname;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([BASE, BASE + 'manifest.webmanifest', BASE + 'icons/icon-192.png', ...PRECACHE.map((p) => BASE + p)]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('joya-108-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(BASE, response.clone());
    return response;
  } catch {
    return (await cache.match(BASE)) || (await cache.match(request)) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  event.respondWith(request.mode === 'navigate' ? networkFirst(request) : cacheFirst(request));
});
