// v3: 코드(JS/CSS/JSON)는 네트워크 우선으로 바꿨다.
// v2는 app.js까지 캐시 우선이라, 재방문자가 새 HTML + 옛 JS 조합을 받아 기능이 깨졌다.
// 캐시 이름을 바꾸면 activate에서 v2 캐시가 지워진다.
const CACHE = 'ddu-static-v3';
const STATIC = ['/logo.png', '/icon-192.png', '/icon-512.png', '/manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(STATIC)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// 네트워크를 먼저 쓰고, 오프라인일 때만 캐시로 대체
function networkFirst(req) {
  return fetch(req).then(res => {
    if (res.ok && req.method === 'GET') {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  }).catch(() => caches.match(req));
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;   // 외부 리소스(폰트 등)는 브라우저 기본 동작

  // API: 항상 네트워크
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(fetch(e.request).catch(() => new Response('[]')));
    return;
  }

  // 페이지와 코드: 네트워크 우선 — 배포하면 바로 반영돼야 한다
  if (e.request.mode === 'navigate' || /\.(html|js|css|json)$/.test(url.pathname) || url.pathname === '/') {
    e.respondWith(networkFirst(e.request));
    return;
  }

  // 이미지·아이콘: 거의 안 바뀌므로 캐시 우선
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
      if (res.ok && e.request.method === 'GET') {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }))
  );
});
