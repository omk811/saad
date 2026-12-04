/* عامل الخدمة لبوابة سعد الرقمية — تخزين مؤقت ذكي ودعم العمل دون اتصال */
const CACHE_NAME = 'saad-portal-v20261204';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './pwa/install.js?v=20261204',
  './pwa/icon-192.png',
  './pwa/icon-512.png',
  './teacher-timetable/teachers.html',
  './teacher-timetable/students.html',
  './teacher-timetable/administration.html',
  './teacher-timetable/assets/portal.css?v=20261204',
  './teacher-timetable/assets/theme.css?v=20261204',
  './teacher-timetable/assets/config.js?v=20261204',
  './teacher-timetable/assets/portal.js?v=20261204',
  './teacher-timetable/assets/school-times.js?v=20261204',
  './teacher-timetable/assets/timetable-2026-11-29.json',
  './teacher-timetable/assets/fonts/noto-sans-arabic-regular.woff2',
  './teacher-timetable/assets/fonts/noto-sans-arabic-bold.woff2'
];

const OFFLINE_HTML =
  '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>بوابة سعد | دون اتصال</title>' +
  '<body style="margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.8 Tahoma,Arial,sans-serif;background:#f4f7f5;color:#0f2b2e;padding:24px">' +
  '<main style="max-width:460px;background:#fff;border:1px solid #d8e4df;border-radius:20px;padding:28px;text-align:center;box-shadow:0 12px 32px rgba(15,43,46,.08)">' +
  '<h1 style="margin:0 0 8px;font-size:1.35rem;color:#125c50">تعذّر الاتصال بالبوابة</h1>' +
  '<p style="margin:0 0 18px;color:#51686b">تحقّق من اتصال الإنترنت ثم أعد المحاولة. الصفحات التي زرتها سابقًا تبقى متاحة تلقائيًا عند حفظها في الذاكرة المؤقتة.</p>' +
  '<button onclick="location.reload()" style="border:0;border-radius:12px;padding:10px 20px;background:#125c50;color:#fff;font:inherit;font-weight:700;cursor:pointer">إعادة المحاولة</button>' +
  '</main></body></html>';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const scope = new URL(self.registration.scope);
  const target = new URL(request.url);
  if (target.origin !== scope.origin || !target.pathname.startsWith(scope.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request, { ignoreSearch: true })
            .then((cached) => cached || new Response(OFFLINE_HTML, {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            }))
        )
    );
    return;
  }

  // Stale-While-Revalidate للأصول الثابتة (CSS/JS/الخطوط/JSON/الأيقونات)
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || networkFetch;
    })
  );
});
