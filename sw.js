/* عامل الخدمة: يجعل المنصة تعمل كتطبيق، والصفحات التي فُتحت من قبل تعمل دون إنترنت.
   الاستراتيجية: الشبكة أولًا (فتظهر أي تحديثات فورًا)، والنسخة المحفوظة عند انقطاع الإنترنت أو بطئه الشديد.
   صور المصحف: من النسخة المحفوظة أولًا لأنها لا تتغير. عند أي تحديث كبير غيّري رقم الإصدار. */
const V = 'ahl-albaqarah-v12';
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
  /* الشبكة أولًا، لكن إن تأخرت أكثر من ٢٫٥ ثانية (إنترنت ضعيف) نعرض النسخة المحفوظة فورًا، والشبكة تحدّثها في الخلفية */
  const net = fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; });
  const saved = () => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('./index.html') : undefined));
  const slow = new Promise(ok => setTimeout(ok, 2500)).then(saved);
  e.respondWith(Promise.race([net.catch(() => null), slow]).then(x => x || saved()).then(x => x || net)
    .catch(() => saved().then(m => m || Response.error())));
  e.waitUntil(net.catch(() => {}));
});
