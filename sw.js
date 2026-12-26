/* E-Sefim â€” Ã§evrimdÄ±ÅŸÄ± Ã§alÄ±ÅŸma iÃ§in servis Ã§alÄ±ÅŸanÄ± (service worker)
   Strateji: Ã¶nce Ã¶nbellek, arkadan gÃ¼ncelle (stale-while-revalidate). Ä°lk aÃ§Ä±lÄ±ÅŸtan sonra internetsiz Ã§alÄ±ÅŸÄ±r. */
const VERSION = 'santiye-sefi-20261226-112327';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest',
  'css/app.css', 'css/modules.css',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.png',
  'js/util.js', 'js/db.js', 'js/sound.js', 'js/calc.js', 'js/calc-plus.js', 'js/calc-field.js', 'js/ui.js', 'js/ui-plus.js', 'js/qr-read.js', 'js/charts.js', 'js/export.js', 'js/knowledge.js', 'js/history.js', 'js/weather.js',
  'js/config.js', 'js/vendor/supabase.js', 'js/sync-core.js', 'js/cloud.js', 'js/push.js',
  'js/views/welcome.js', 'js/views/account.js', 'js/views/dashboard.js', 'js/views/projects.js', 'js/views/expenses.js', 'js/views/hakedis.js', 'js/views/contracts.js',
  'js/views/sales.js', 'js/views/workforce.js', 'js/views/stock.js', 'js/views/diary.js', 'js/views/safety.js',
  'js/views/machines.js', 'js/cad-core.js', 'js/cad-gl.js', 'js/cad-samples.js', 'js/cad-load.js', 'js/views/dwg.js', 'js/nlu.js', 'js/cad-knowledge.js', 'js/views/dwg-ai.js', 'js/vendor/cad-reader.js', 'js/vendor/pdf.js', 'js/vendor/pdf.worker.js', 'js/vendor/pdf-wasm/jbig2.wasm', 'js/vendor/pdf-wasm/openjpeg.wasm', 'js/vendor/pdf-wasm/qcms_bg.wasm', 'js/views/ai.js', 'js/views/calendar.js', 'js/views/crm.js', 'js/views/quotes.js', 'js/views/cash.js', 'js/views/gate.js', 'js/views/sitelog.js', 'js/views/sgk.js', 'js/views/docs.js', 'js/views/extras.js', 'js/views/scan.js', 'js/views/paste.js', 'js/views/assets.js', 'js/views/hse.js', 'js/views/letters.js', 'js/views/ai-plus.js', 'js/views/ai-cloud.js', 'js/views/guide.js', 'js/views/reports.js', 'js/views/concrete.js', 'js/views/orders.js', 'js/views/todos.js', 'js/views/forms.js', 'js/views/settings.js', 'js/views/palette.js', 'js/views/projpanel.js', 'js/views/buy.js', 'js/access.js', 'js/app.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/satis/')) return;      // satÄ±ÅŸ sayfalarÄ± hep internetten okunur (fiyat ve Ã¶deme sonucu eskimesin)
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
      return hit || net;
    })
  );
});

/* Uygulama kapalÄ±yken gelen hatÄ±rlatma (js/push.js abone olur, push-send gÃ¶nderir) */
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch (x) { /* boÅŸ ileti */ }
  e.waitUntil(self.registration.showNotification(d.title || 'E-Sefim', { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || 'e-sefim', data: { url: /^#\/[a-z]+$/.test(d.url) ? d.url : '#/dashboard' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const url = new URL(e.notification.data.url, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => { const c = l.find((x) => x.url.startsWith(self.registration.scope) && !x.url.includes('/satis/')); return c ? c.focus().then((w) => w.navigate(url)) : self.clients.openWindow(url); }));
});
