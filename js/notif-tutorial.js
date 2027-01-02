/* Tutorial notifikasi untuk pengajar: kenali HP, satu langkah per layar bergambar, nyalakan, kirim tes, "Sudah muncul?".
 * Terbuka sendiri selama notifikasi belum menyala di perangkat ini ("Nanti saja" menunda 20 jam).
 * Juga lewat tombol ajakan di halaman guru dan dari "? Panduan". Penyalaan memakai js/push.js (MTO_PUSH). */
(function () {
  'use strict';
  var ua = navigator.userAgent || '';
  var iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var android = /Android/.test(ua);
  var HP = iOS ? 'iPhone' : (android ? 'Android' : 'Laptop');
  var mandiri = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  /* Browser di dalam aplikasi lain (WhatsApp, Instagram, Facebook) tidak bisa memasang atau menerima notifikasi. */
  var dalamApp = /FBAN|FBAV|Instagram|Line\/|; wv\)/.test(ua) || (iOS && !mandiri && !/Safari\//.test(ua));
  var bukanSafari = iOS && !mandiri && (dalamApp || /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua));
  var vi = /OS (\d+)_(\d+)/.exec(ua), iosLama = iOS && !!vi && (+vi[1] < 16 || (+vi[1] === 16 && +vi[2] < 4));
  var ALAMAT = 'mahkotatahfizh.com/profil';
  var aktif = null; /* null = belum diperiksa */

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function tebal(t) { var p = el('p', 'nf-teks'); String(t).split('**').forEach(function (s, i) { p.appendChild(i % 2 ? el('b', '', s) : document.createTextNode(s)); }); return p; }
  function tombol(c, x, klik) { var b = el('button', c, x); b.type = 'button'; b.addEventListener('click', klik); return b; }
  function push() { return window.MTO_PUSH; }
  function uji() { var t = window.MTO_TRIAL; return !!t && (t.aktif() || t.latihan()); }
  function periksa() {
    var p = push();
    if (!p || !p.sb) return;
    p.status().then(function (s) { aktif = s === 'aktif'; document.body.classList.toggle('notif-aktif', aktif); }, function () { aktif = false; });
  }
  function tunda() { try { return Date.now() - Number(localStorage.getItem('mto_notif_tunda') || 0) < 20 * 3600 * 1000; } catch (e) { return true; } }
  /* Dipakai js/tur.js: tutorial notifikasi didahulukan dari tur halaman. */
  function perlu() { return !tunda() && aktif !== true; }

  /* ---------- Gambar petunjuk (tiruan sederhana, bukan tangkapan layar) ---------- */
  var BAGIKAN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>';
  var GAMBAR = {
    bagikan: '<div class="nf-bar"><i>‹</i><span>mahkotatahfizh.com</span><em>•••</em></div><div class="nf-bar"><i>‹</i><i>›</i><em class="nf-sorot">' + BAGIKAN + '</em><i>▢</i></div>',
    tambah: '<div class="nf-daftar"><div>Salin</div><div>Tambahkan Penanda</div><div class="nf-sorot">Tambah ke Layar Utama <b>＋</b></div></div>',
    konfirmasi: '<div class="nf-bar"><i>Batal</i><span>Tambah ke Layar Utama</span><em class="nf-sorot">Tambah</em></div>',
    ikon: '<div class="nf-ikon"><i></i><i></i><i></i><div class="nf-sorot"><img src="/img/ikon-192.png" alt=""><small>Mahkota</small></div></div>',
    izin: '<div class="nf-tanya"><p>"Mahkota" ingin mengirimi Anda notifikasi</p><div><span>Jangan Izinkan</span><span class="nf-sorot">Izinkan</span></div></div>',
    notif: '<div class="nf-notif nf-sorot"><img src="/img/ikon-192.png" alt=""><div><b>Mahkota Tahfizh</b><small>Notifikasi tes berhasil</small></div></div>'
  };

  /* ---------- Langkah ---------- */
  var SALIN = { teks: 'Halaman ini sedang dibuka di dalam aplikasi lain, jadi notifikasi tidak bisa dinyalakan. Tekan **Salin alamat**, buka **%s**, lalu tempel di bagian alamat.', salin: true };
  function langkah(hp) {
    var ini = hp === HP, l = [];
    if (hp === 'iPhone') {
      if (ini && iosLama) return [{ teks: 'iPhone Anda masih versi lama. Notifikasi butuh **iOS 16.4** atau lebih baru. Buka **Pengaturan → Umum → Pembaruan Perangkat Lunak**, perbarui, lalu buka halaman ini lagi.' }];
      if (ini && bukanSafari) return [{ teks: SALIN.teks.replace('%s', 'Safari'), salin: true }];
      if (!ini || !mandiri) return [
        { teks: 'Tekan tombol **Bagikan** (kotak dengan panah ke atas) di bagian bawah Safari. Kalau tidak kelihatan, tekan dulu **•••**.', g: 'bagikan' },
        { teks: 'Geser daftarnya ke bawah, lalu tekan **Tambah ke Layar Utama**.', g: 'tambah' },
        { teks: 'Tekan **Tambah** di kanan atas. Kalau ada pilihan "Buka sebagai Aplikasi Web", biarkan menyala.', g: 'konfirmasi' },
        { teks: 'Sekarang **tutup Safari**. Buka ikon **Mahkota** di layar utama HP, lalu masuk seperti biasa. Panduan ini akan muncul lagi di sana.', g: 'ikon', henti: true }
      ];
      return [nyala(ini), tes(ini)];
    }
    if (ini && (dalamApp || !push().mendukung)) return [{ teks: SALIN.teks.replace('%s', 'Chrome'), salin: true }];
    l.push(nyala(ini), tes(ini));
    return l;
  }
  function nyala(ini) { return { teks: 'Tekan **Nyalakan notifikasi** di bawah. Kalau muncul pertanyaan, pilih **Izinkan**.', g: 'izin', aksi: ini ? 'nyala' : null }; }
  function tes(ini) { return { teks: 'Tekan **Kirim notifikasi tes**, lalu lihat bagian atas layar (di laptop: pojok layar).', g: 'notif', aksi: ini ? 'tes' : null }; }
  var BLOKIR = {
    iPhone: 'Buka **Pengaturan** HP → **Notifikasi** → **Mahkota** → nyalakan **Izinkan Notifikasi**. Lalu buka lagi aplikasi Mahkota.',
    Android: 'Di Chrome, tekan **ikon di kiri alamat situs** → **Izin** → **Notifikasi** → **Izinkan**. Lalu muat ulang halaman.',
    Laptop: 'Klik **ikon di kiri alamat situs** → **Notifikasi** → **Izinkan**. Lalu muat ulang halaman.'
  };
  var BANTU = {
    iPhone: ['Mode **Fokus / Jangan Ganggu** harus mati.', '**Pengaturan → Notifikasi → Mahkota**: Izinkan Notifikasi menyala, dan "Layar Terkunci" serta "Spanduk" dicentang.'],
    Android: ['**Pengaturan HP → Aplikasi → Chrome → Notifikasi** harus menyala.', 'Matikan **Jangan Ganggu** dan hemat baterai untuk Chrome.'],
    Laptop: ['Di Windows: **Pengaturan → Sistem → Notifikasi**, pastikan browser menyala. Di Mac: **Pengaturan Sistem → Notifikasi**.', 'Matikan mode **Jangan Ganggu**.']
  };

  /* ---------- Layar ---------- */
  var dlg = null;
  function tutup() { if (!dlg) return; var d = dlg; dlg = null; if (d.open) d.close(); d.remove(); periksa(); }
  function nanti() { try { localStorage.setItem('mto_notif_tunda', String(Date.now())); } catch (e) { /* abaikan */ } tutup(); }
  function layar(judul, isi) {
    if (!dlg) {
      dlg = el('dialog', 'tur-misi nf'); document.body.appendChild(dlg);
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); nanti(); });
    }
    dlg.textContent = ''; dlg.setAttribute('aria-label', judul);
    var w = el('div', 'tur-misi-isi'); w.appendChild(el('h2', '', judul));
    isi.forEach(function (n) { if (n) w.appendChild(n); });
    dlg.appendChild(w); if (!dlg.open) dlg.showModal();
  }
  function awal(hp) {
    var pilih = el('div', 'nf-pilih');
    ['iPhone', 'Android', 'Laptop'].forEach(function (n) { var b = tombol('', n, function () { awal(n); }); b.setAttribute('aria-pressed', String(n === hp)); pilih.appendChild(b); });
    layar('Nyalakan notifikasi', [
      tebal('Supaya pengingat sesi dan kabar penting **langsung muncul di HP**, walaupun website sedang tidak dibuka. Cukup sekali saja.'),
      el('p', 'tur-misi-ket', hp === HP ? 'Perangkat Anda: ' + hp + '.' : 'Ini hanya contoh untuk ' + hp + '. Untuk menyalakannya, buka di perangkat itu.'), pilih,
      tombol('tur-lanjut', 'Mulai', function () { tampil(hp, langkah(hp), 0); }),
      tombol('tur-lewati', 'Nanti saja', nanti)
    ]);
  }
  function tampil(hp, l, i) {
    var s = l[i]; if (!s) { tutup(); return; }
    var gambar = null, pesan = el('p', 'nf-pesan'); pesan.setAttribute('role', 'alert'); pesan.hidden = true;
    function lapor(t) { pesan.hidden = !t; pesan.textContent = ''; if (t) pesan.appendChild(tebal(t)); }
    if (s.g) { gambar = el('div', 'nf-gambar'); gambar.setAttribute('aria-hidden', 'true'); gambar.innerHTML = GAMBAR[s.g]; }
    var utama;
    if (s.salin) utama = tombol('tur-lanjut', 'Salin alamat', function () {
      var ok = function () { utama.textContent = 'Tersalin ✓'; }, gagal = function () { lapor('Ketik sendiri: **' + ALAMAT + '**'); };
      if (navigator.clipboard) navigator.clipboard.writeText('https://' + ALAMAT).then(ok, gagal); else gagal();
    });
    else if (s.aksi === 'nyala') utama = tombol('tur-lanjut', 'Nyalakan notifikasi', function () {
      if (uji()) { tampil(hp, l, i + 1); return; }
      utama.disabled = true; lapor('Sebentar…');
      push().nyalakan().then(function () { aktif = true; document.body.classList.add('notif-aktif'); tampil(hp, l, i + 1); }, function (e) {
        utama.disabled = false;
        lapor(window.Notification && Notification.permission === 'denied' ? 'Notifikasi terlanjur **diblokir**. ' + BLOKIR[hp] : (e && e.message) || 'Belum berhasil, coba lagi.');
      });
    });
    else if (s.aksi === 'tes') utama = tombol('tur-lanjut', 'Kirim notifikasi tes', function () {
      if (uji()) { tanya(hp, l, i); return; }
      utama.disabled = true; lapor('Mengirim…');
      push().tes('/profil').then(function () { tanya(hp, l, i); }, function (e) { utama.disabled = false; lapor((e && e.message) || 'Tes gagal dikirim.'); });
    });
    else utama = tombol('tur-lanjut', s.henti || i === l.length - 1 ? 'Saya mengerti' : 'Sudah, lanjut', function () { if (s.henti || i === l.length - 1) nanti(); else tampil(hp, l, i + 1); });
    layar(l.length > 1 ? 'Langkah ' + (i + 1) + ' dari ' + l.length : 'Perlu dilakukan dulu', [
      tebal(s.teks), gambar, pesan, uji() && s.aksi ? el('p', 'tur-misi-ket', 'Mode uji coba: tidak ada yang benar-benar dinyalakan.') : null, utama,
      tombol('tur-balik', 'Kembali', function () { if (i > 0) tampil(hp, l, i - 1); else awal(hp); }),
      tombol('tur-lewati', 'Nanti saja', nanti)
    ]);
  }
  function tanya(hp, l, i) {
    layar('Sudah muncul?', [
      tebal('Lihat bagian atas layar (di laptop: pojok layar). Apakah ada notifikasi dari **Mahkota**?'),
      tombol('tur-lanjut', 'Ya, sudah muncul', function () {
        layar('Selesai ✓', [tebal('Notifikasi sudah aktif di perangkat ini. Kalau ganti HP, ulangi panduan ini dari tombol **? Panduan**.'), tombol('tur-lanjut', 'Tutup', tutup)]);
      }),
      tombol('tur-balik', 'Belum muncul', function () {
        var ul = el('ul', 'nf-bantu'); BANTU[hp].forEach(function (t) { var li = el('li'); li.appendChild(tebal(t)); ul.appendChild(li); });
        layar('Coba periksa ini', [ul, tombol('tur-lanjut', 'Kirim tes lagi', function () { tampil(hp, l, i); }),
          el('p', 'tur-misi-ket', 'Masih tidak muncul? Hubungi admin dan sebutkan jenis HP Anda.'), tombol('tur-lewati', 'Tutup', nanti)]);
      })
    ]);
  }
  function buka() {
    /* Tombol kembali HP bisa menutup dialog tanpa lewat tutup(): buang sisanya supaya tombol tetap bisa dipakai (laporan bug #17). */
    if (dlg && !dlg.open) { dlg.remove(); dlg = null; }
    if (push() && !dlg) awal(HP);
  }

  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-notif]'); if (b) buka(); });
  /* Terbuka sendiri: hanya akun pengajar yang asli (bukan mode lihat, uji coba, atau latihan) dan tidak ada panel lain. */
  var sekali = false;
  setInterval(function () {
    if (aktif === null) { periksa(); return; }
    var b = document.body, s = document.querySelector('#gkApp .gk-stat');
    if (sekali || dlg || !perlu() || uji() || !b.classList.contains('mode-guru') || b.classList.contains('lihat-guru') || !s || !s.getBoundingClientRect().width || document.querySelector('dialog[open]')) return;
    sekali = true; awal(HP);
  }, 700);
  window.MTO_NOTIF = { buka: buka, perlu: perlu };
})();
