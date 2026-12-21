/* عامل الخدمة: يجعل المنصة تعمل كتطبيق، والصفحات التي فُتحت من قبل تعمل دون إنترنت.
   الاستراتيجية: الشبكة أولًا (فتظهر أي تحديثات فورًا)، والنسخة المحفوظة عند انقطاع الإنترنت.
   صور المصحف: من النسخة المحفوظة أولًا لأنها لا تتغير. عند أي تحديث كبير غيّري رقم الإصدار. */
const V = 'ahl-albaqarah-v5';
const PAGES = 'ahl-albaqarah-pages'; /* صور المصحف لا تتغير: مخزن مستقل لا يُمسح مع التحديثات */
const SHELL = ['./', './index.html', './css/style.css', './manifest.webmanifest', './images/logo.jpg', './images/rub-end.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== PAGES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return; /* التلاوة ونموذج الآراء من الشبكة دائمًا */
  if (u.pathname.includes('/images/pages/')) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(PAGES).then(x => x.put(r, c)); } return res; })));
    return;
  }
  e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; })
    .catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
