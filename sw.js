/* 피클 AI 사무실 · 서비스 워커
   껍데기(index/styles/app/아이콘)는 미리 받아두고, data.json 은 항상 네트워크 우선. */

const VERSION = 'pickle-office-v2';
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'map.svg',
  'app.js',
  'manifest.json',
  'assets/boss.webp',
  'assets/noctura.webp',
  'assets/cafe.webp',
  'assets/shorts.webp',
  'assets/tistory.webp',
  'assets/coupang.webp',
  'assets/naverpay.webp',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(SHELL))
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

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 폰트 등 외부 리소스는 그대로 둔다

  const isData = url.pathname.endsWith('/data.json') || url.pathname.endsWith('data.json');

  // 1) 현황 데이터: 네트워크 우선, 실패하면 마지막 성공본
  if (isData) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put('data.json', copy));
          return res;
        })
        .catch(() => caches.match('data.json'))
    );
    return;
  }

  // 2) 화면 이동: 네트워크 우선, 오프라인이면 캐시된 index
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put('index.html', copy));
          return res;
        })
        .catch(() => caches.match('index.html'))
    );
    return;
  }

  // 3) 그 밖의 정적 파일: 캐시 우선 + 뒤에서 갱신
  event.respondWith(
    caches.match(req).then((hit) => {
      const refresh = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || refresh;
    })
  );
});
