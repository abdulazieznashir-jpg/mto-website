/* Halaman "Siapa Online" (khusus Pembina): yang sedang online sekarang + rekap hari ini, 7 hari, 30 hari. */
(function () {
  'use strict';
  var HARI = 1, GRUP = 'semua', DATA = null, NOMOR = 0;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function boleh() { var t = document.body.getAttribute('data-tampilan'); return !!(window.MTO_ADMIN && window.MTO_ADMIN.peran === 'owner') && (!t || t === 'owner'); }
  function pasangMenu() {
    var ok = boleh();
    Array.prototype.forEach.call(document.querySelectorAll('[data-owner-online]'), function (el) {
      var mau = ok ? '' : 'none';
      if (el.style.display !== mau) { el.style.display = mau; el.classList.toggle('ol-siap', ok); var a = el.querySelector('a'); if (a) a.style.display = mau; }
    });
  }
  function lama(m) { return m < 1 ? '< 1 mnt' : m < 60 ? m + ' mnt' : Math.floor(m / 60) + ' j' + (m % 60 ? ' ' + (m % 60) + ' mnt' : ''); }
  function lalu(iso, kini) {
    if (!iso) return 'belum pernah tercatat';
    var m = Math.max(0, Math.round((new Date(kini) - new Date(iso)) / 60000));
    if (m < 60) return 'terlihat ' + Math.max(1, m) + ' mnt lalu';
    if (m < 1440) return 'terlihat ' + Math.floor(m / 60) + ' jam lalu';
    return 'terlihat ' + Math.floor(m / 1440) + ' hari lalu';
  }
  var NAMA_GRUP = { admin: 'Admin', guru: 'Pengajar' };
  function orang(g) { return DATA.orang.filter(function (x) { return x.grup === g; }); }
  function ubin(g) {
    var a = orang(g), on = a.filter(function (x) { return x.online; }).length;
    return '<div class="ol-ubin ol-' + g + '"><span>' + NAMA_GRUP[g] + ' online sekarang</span><b>' + on + '<small> / ' + a.length + '</small></b></div>';
  }
  function chipOnline() {
    var a = DATA.orang.filter(function (x) { return x.online; });
    if (!a.length) return '<p class="ol-kosong">Belum ada yang online saat ini.</p>';
    return '<ul class="ol-chip">' + a.map(function (x) { return '<li class="ol-' + x.grup + '"><i></i>' + esc(x.nama) + '<small>' + NAMA_GRUP[x.grup] + '</small></li>'; }).join('') + '</ul>';
  }
  function ringkas(g) {
    var a = orang(g), kini = a.filter(function (x) { return x.hari_aktif > 0; }).length, dulu = a.filter(function (x) { return x.aktif_lalu; }).length, s = kini - dulu;
    var banding = HARI === 1 ? 'kemarin' : HARI + ' hari sebelumnya';
    var puncak = DATA.grafik.reduce(function (m, x) { return Math.max(m, x[g]); }, 0);
    var batang = DATA.grafik.map(function (x, i) {
      var label = HARI === 1 ? x.label + '.00' : new Date(x.label + 'T12:00:00+07:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      var tampil = HARI === 1 ? i % 6 === 0 : HARI === 7 ? true : i % 7 === 1;
      return '<li title="' + esc(label) + ': ' + x[g] + ' orang"><em>' + (HARI === 7 && x[g] ? x[g] : '') + '</em><i style="height:' + (puncak ? Math.round(x[g] * 100 / puncak) : 0) + '%"></i><small>' +
        (tampil ? esc(HARI === 1 ? x.label : HARI === 7 ? label.split(' ')[0] : label) : '') + '</small></li>';
    }).join('');
    return '<section class="ol-kartu ol-' + g + '"><h3>' + NAMA_GRUP[g] + '</h3>' +
      '<p class="ol-angka"><b>' + kini + '</b> dari ' + a.length + ' orang sempat online</p>' +
      '<p class="ol-banding">' + (s === 0 ? 'Sama dengan ' : (s > 0 ? '▲ ' + s : '▼ ' + -s) + ' dibanding ') + banding + '</p>' +
      '<ol class="ol-grafik" role="img" aria-label="Jumlah ' + NAMA_GRUP[g].toLowerCase() + ' online per ' + (HARI === 1 ? 'jam' : 'hari') + ', tertinggi ' + puncak + '">' + batang + '</ol>' +
      '<p class="ol-sumbu">Per ' + (HARI === 1 ? 'jam (WIB)' : 'hari') + ' · tertinggi ' + puncak + ' orang</p></section>';
  }
  function baris(x) {
    return '<li class="ol-' + x.grup + (x.online ? ' ol-on' : '') + '"><i></i><div><b>' + esc(x.nama) + '</b><small>' + NAMA_GRUP[x.grup] + ' · ' + (x.online ? 'online sekarang' : esc(lalu(x.terakhir, DATA.sekarang))) + '</small></div>' +
      '<span><b>' + (x.hari_aktif ? lama(x.menit) : '–') + '</b><small>' + (HARI === 1 ? '' : x.hari_aktif + ' dari ' + HARI + ' hari') + '</small></span></li>';
  }
  function gambar() {
    var w = $('olIsi'); if (!w || !DATA) return;
    var semua = DATA.orang.filter(function (x) { return GRUP === 'semua' || x.grup === GRUP; });
    var ada = semua.filter(function (x) { return x.hari_aktif > 0; }), tidak = semua.filter(function (x) { return !x.hari_aktif; });
    var pilih = function (attr, daftar, kini) {
      return '<div class="ol-pilih" role="group">' + daftar.map(function (p) { return '<button type="button" ' + attr + '="' + p[0] + '" aria-pressed="' + (p[0] === kini) + '">' + p[1] + '</button>'; }).join('') + '</div>';
    };
    var sejak = DATA.sejak && DATA.sejak.guru;
    var buka = w.querySelector('details') && w.querySelector('details').open;
    w.innerHTML = '<div class="ol-dua">' + ubin('admin') + ubin('guru') + '</div>' + chipOnline() +
      '<h2 class="ol-judul">Rekap</h2>' + pilih('data-ol-hari', [[1, 'Hari ini'], [7, '7 hari'], [30, '30 hari']], HARI) +
      '<div class="ol-dua ol-lebar">' + ringkas('admin') + ringkas('guru') + '</div>' +
      '<h2 class="ol-judul">Per orang</h2>' + pilih('data-ol-grup', [['semua', 'Semua'], ['admin', 'Admin'], ['guru', 'Pengajar']], GRUP) +
      (ada.length ? '<ul class="ol-daftar">' + ada.map(baris).join('') + '</ul>' : '<p class="ol-kosong">Belum ada yang tercatat pada rentang ini.</p>') +
      (tidak.length ? '<details class="ol-tidak"' + (buka ? ' open' : '') + '><summary>Tidak tercatat online (' + tidak.length + ')</summary><ul class="ol-daftar">' + tidak.map(baris).join('') + '</ul></details>' : '') +
      '<p class="ol-catat">Online berarti aplikasi sedang terbuka. Ini bukan ukuran kinerja: mengajar lewat WhatsApp atau Zoom tidak ikut tercatat. ' +
      (sejak ? 'Data pengajar tercatat sejak ' + new Date(sejak + 'T12:00:00+07:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) + '.' : 'Data pengajar belum ada; mulai terisi saat pengajar membuka aplikasi.') + ' Pengajar yang belum punya email akun tidak dihitung.</p>';
  }
  function muat() {
    var sb = window.MTO_ADMIN && window.MTO_ADMIN.sb, w = $('olIsi');
    if (!sb || !w || !boleh()) return;
    var n = ++NOMOR;
    if (!DATA) w.innerHTML = '<p class="ol-kosong">Memuat…</p>';
    Promise.resolve(sb.rpc('owner_online', { p_hari: HARI })).then(function (r) {
      if (n !== NOMOR) return;
      if (r.error || !r.data) throw new Error('gagal');
      DATA = r.data; gambar();
    }).catch(function () { if (n === NOMOR) w.innerHTML = '<p class="ol-kosong">Data belum bisa dimuat. <button type="button" data-ol-ulang>Coba lagi</button></p>'; });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ol-hari], [data-ol-grup], [data-ol-ulang]'); if (!b) return;
    if (b.hasAttribute('data-ol-hari')) { HARI = Number(b.getAttribute('data-ol-hari')); muat(); }
    else if (b.hasAttribute('data-ol-grup')) { GRUP = b.getAttribute('data-ol-grup'); gambar(); }
    else muat();
  });
  window.MTO_ONLINE = muat;
  /* Halaman dibuka langsung di #online: akun belum siap saat rute pertama, jadi diulang sampai terisi. */
  setInterval(function () { pasangMenu(); var w = $('olIsi'); if (location.hash === '#online' && w && !w.firstChild) muat(); }, 1000);
  setInterval(function () { if (!document.hidden && location.hash === '#online') muat(); }, 60000);
})();
