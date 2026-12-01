/* 피클 AI 사무실 · 서비스 워커
   원칙: 온라인일 때는 **항상 네트워크가 이긴다** (배포 직후 폰에서도 바로 새 화면).
   네트워크가 없을 때만 마지막으로 받아 둔 사본을 쓰고, data.json 은 늘 네트워크 우선. */

const VERSION = 'pickle-office-v9';
const SHELL = [
  './',
  'index.html',
  'styles.css?v=9',
  'map.svg?v=8',
  'app.js?v=9',
  'manifest.json',
  'assets/boss.webp',
  'assets/noctura.webp',
  'assets/cafe.webp',
  'assets/shorts.webp',
  'assets/tistory.webp',
  'assets/coupang.webp',
  'assets/naverpay.webp',
  'assets/ktwist.webp',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      // 하나가 실패해도 설치는 끝까지 (404 하나로 오프라인 캐시 전체를 잃지 않게)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function put(request, response) {
  if (response && response.ok) {
    const copy = response.clone();
    caches.open(VERSION).then((c) => c.put(request, copy)).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 폰트 등 외부 리소스는 그대로 둔다

  // 1) 화면 이동: 네트워크 우선, 오프라인이면 캐시된 index
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => put('index.html', res))
        .catch(() => caches.match('index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  // 2) 현황 데이터: 네트워크 우선(캐시 금지), 실패하면 마지막 성공본
  if (url.pathname.endsWith('data.json')) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => put('data.json', res))
        .catch(() => caches.match('data.json').then((hit) => hit || Response.error()))
    );
    return;
  }

  // 3) 그 밖의 정적 파일: 네트워크 우선 → 실패하면 캐시
  //    cache:'no-cache' 는 브라우저 HTTP 캐시를 '재검증'해서 쓴다 (max-age=600 때문에
  //    배포 후 10분씩 옛 파일이 보이던 문제 방지)
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => put(req, res))
      .catch(() => caches.match(req).then((hit) => hit || Response.error()))
  );
});
