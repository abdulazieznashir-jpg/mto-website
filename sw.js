/* Service worker Mahkota: hanya untuk notifikasi push. Tidak menyimpan cache halaman. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
/* Angka merah di ikon aplikasi (seperti WhatsApp): dihitung naik tiap notifikasi masuk; halaman menyamakannya dengan jumlah yang belum dibaca saat dibuka. */
function bacaLencana() { return caches.open('mto-lencana').then(function (c) { return c.match('/n'); }).then(function (r) { return r ? r.text() : '0'; }).then(function (t) { return Number(t) || 0; }).catch(function () { return 0; }); }
function tulisLencana(n) { return caches.open('mto-lencana').then(function (c) { return c.put('/n', new Response(String(n))); }).catch(function () { /* abaikan */ }); }
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { judul: 'Mahkota Tahfizh', isi: e.data ? e.data.text() : '' }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.judul || 'Mahkota Tahfizh', {
      body: d.isi || '', icon: '/img/ikon-192.png', badge: '/img/ikon-192.png', data: { url: d.url || '/admin' }, tag: d.tag || undefined
    }),
    bacaLencana().then(function (n) {
      n += 1; return tulisLencana(n).then(function () { if (self.navigator && self.navigator.setAppBadge) return self.navigator.setAppBadge(n); });
    }).catch(function () { /* perangkat tanpa dukungan lencana */ })
  ]));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/admin';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) { if (list[i].url.indexOf(url) !== -1 && 'focus' in list[i]) return list[i].focus(); }
    return self.clients.openWindow(url);
  }));
});
