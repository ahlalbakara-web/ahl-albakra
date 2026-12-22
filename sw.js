/* عامل الخدمة: الشبكة أولًا دائمًا لصفحات وملفات المنصة حتى تظهر التحديثات فورًا،
   والنسخة المحفوظة عند انقطاع الإنترنت فقط. صور المصحف من المحفوظة أولًا لأنها لا تتغير. */
const V = 'ahl-albaqarah-v19';
const PAGES = 'ahl-albaqarah-pages';
const SHELL = ['./', './index.html?v=19', './css/style.css?v=19', './manifest.webmanifest', './images/logo.jpg', './images/rub-end.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== PAGES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/images/pages/')) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(PAGES).then(x => x.put(r, c)); } return res; })));
    return;
  }
  /* html/js/css: شبكة أولًا دون سباق زمني يعرض نسخة قديمة؛ المحفوظة عند فشل الشبكة فقط */
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); }
    return res;
  }).catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('./index.html?v=19') : Response.error()))));
});
