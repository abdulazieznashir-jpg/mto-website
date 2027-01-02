/* Lapor bug dari dalam aplikasi: tombol kecil di tepi kanan, screenshot otomatis, coret / tutup data, tulis catatan, kirim.
 * Hanya muncul bila sudah masuk akun. Dipakai di semua halaman aplikasi (admin, guru/peserta, tim, keuangan, HRD, dll).
 * Sengaja memakai XMLHttpRequest, bukan fetch: Mode Latihan (js/mode-trial.js) menahan fetch, padahal laporan harus tetap terkirim.
 * Tanya-jawab: satu pertanyaan dipegang satu orang; ia menjawab, atau menekan "Saya tidak tahu" dan meneruskannya (design/referensi-tanya-bug.md).
 * Database: supabase/migrations/20261230100000_lapor_bug.sql dan 20270106090000_lapor_bug_tanya_bergilir.sql */
(function () {
  'use strict';
  var URL_SB = 'https://bvltmjurkgnzmwtgdaic.supabase.co', KUNCI = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var PUSTAKA = 'js/vendor/html2canvas-pro.min.js?v=2.7.0';
  var STATUS = { baru: 'Baru', dikerjakan: 'Sedang dikerjakan', selesai: 'Sudah diperbaiki', bukan_bug: 'Bukan bug' };
  var galat = [], tombol = null, titik = null, dlg = null, sibuk = false;

  /* Kesalahan program terakhir ikut dikirim, supaya pelapor tidak perlu menjelaskan hal teknis. */
  function catatGalat(s) { galat.push(String(s).slice(0, 300)); if (galat.length > 5) galat.shift(); }
  window.addEventListener('error', function (e) { if (e.message) catatGalat(e.message + ' @ ' + String(e.filename || '').split('/').pop().split('?')[0] + ':' + e.lineno); });
  window.addEventListener('unhandledrejection', function (e) { catatGalat((e.reason && e.reason.message) || e.reason); });

  function sesi() {
    try { var s = JSON.parse(localStorage.getItem('sb-bvltmjurkgnzmwtgdaic-auth-token')); return s && s.access_token && s.user && s.user.email ? s : null; } catch (e) { return null; }
  }
  function kirim(jalur, badan, jenis) {
    return new Promise(function (ok, gagal) {
      var s = sesi();
      if (!s) return gagal(new Error('Sesi masuk berakhir. Masuk lagi, lalu kirim ulang.'));
      var x = new XMLHttpRequest();
      x.open('POST', URL_SB + jalur);
      x.timeout = 45000;
      x.setRequestHeader('apikey', KUNCI);
      x.setRequestHeader('Authorization', 'Bearer ' + s.access_token);
      x.setRequestHeader('Content-Type', jenis || 'application/json');
      x.onload = function () {
        var d = null;
        try { d = x.responseText ? JSON.parse(x.responseText) : null; } catch (e) { /* bukan JSON */ }
        if (x.status >= 200 && x.status < 300) return ok(d);
        if (x.status === 401 || (d && /jwt/i.test(d.message || ''))) return gagal(new Error('Sesi masuk perlu disegarkan. Muat ulang halaman, lalu coba lagi.'));
        gagal(new Error((d && d.message) || 'Gagal (' + x.status + ').'));
      };
      x.onerror = x.ontimeout = function () { gagal(new Error('Internet bermasalah. Coba lagi.')); };
      x.send(jenis ? badan : JSON.stringify(badan || {}));
    });
  }
  function latihan() { return !!(window.MTO_TRIAL && window.MTO_TRIAL.latihan()); }
  /* Latihan tanya-jawab: lewat fetch, supaya dijawab data contoh dan tidak ada yang terkirim. Laporan bug sungguhan tetap lewat XHR. */
  function rpc(nama, arg) {
    if (!adaContoh() || nama === 'lapor_bug_kirim') return kirim('/rest/v1/rpc/' + nama, arg);
    return window.fetch(URL_SB + '/rest/v1/rpc/' + nama, { method: 'POST', body: JSON.stringify(arg || {}) }).then(function (x) { return x.json(); });
  }
  function adaContoh() { return !!(latihan() && window.MTO_CONTOH && window.MTO_CONTOH.tanyaBug && window.MTO_CONTOH.tanyaBug()); }

  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks) e.textContent = teks; return e; }
  function btn(cls, teks, klik) { var b = el('button', cls, teks); b.type = 'button'; if (klik) b.addEventListener('click', klik); return b; }

  var CSS = '#mtoLapor{position:fixed;right:0;z-index:2147482000;width:44px;min-height:52px;padding:6px 2px;border:1px solid #B3261E;border-right:0;border-radius:14px 0 0 14px;background:#fff;color:#B3261E;font:700 10px/1.2 Inter,-apple-system,system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.18);cursor:pointer;touch-action:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;opacity:.94}' +
    '#mtoLapor b{font-size:18px;line-height:1}#mtoLapor i{position:absolute;top:3px;left:4px;width:9px;height:9px;border-radius:50%;background:#B3261E}#mtoLapor i[hidden]{display:none}' +
    'dialog.lb{box-sizing:border-box;width:min(560px,calc(100vw - 16px));max-height:calc(100dvh - 16px);margin:auto;padding:16px;border:0;border-radius:18px;background:#fff;color:#1D1D1F;overflow:auto;font:400 15px/1.45 Inter,-apple-system,system-ui,sans-serif;text-align:left;box-shadow:0 20px 60px rgba(0,0,0,.35)}' +
    'dialog.lb::backdrop{background:rgba(0,0,0,.55)}dialog.lb *{box-sizing:border-box}dialog.lb h2{margin:0;font-size:18px;color:#1D1D1F}' +
    '.lb-atas{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}' +
    '.lb-b{min-height:40px;padding:8px 14px;border:1px solid #D8D0C2;border-radius:12px;background:#fff;color:#1D1D1F;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}' +
    '.lb-b[aria-pressed=true]{background:#1D1D1F;border-color:#1D1D1F;color:#fff}.lb-b:disabled{opacity:.5}' +
    '.lb-utama{width:100%;min-height:48px;background:#8C6526;border-color:#8C6526;color:#fff;font-size:15px}' +
    '.lb-alat{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}' +
    '.lb-gbr{display:block;max-width:100%;max-height:46dvh;margin:0 auto;border:1px solid #ECE7DE;border-radius:10px;touch-action:none;cursor:crosshair}' +
    'dialog.lb label{display:block;margin:12px 0 4px;font-weight:600;font-size:14px}' +
    'dialog.lb textarea,dialog.lb select,dialog.lb input[type=text]{display:block;width:100%;padding:10px 12px;border:1px solid #D8D0C2;border-radius:12px;background:#fff;color:#1D1D1F;font:400 16px/1.4 Inter,system-ui,sans-serif}' +
    '.lb-kecil{font-size:13px;color:#6E6E73;margin:6px 0}.lb-salah{color:#B3261E;font-weight:600;margin:8px 0}' +
    '.lb-item{border:1px solid #ECE7DE;border-radius:14px;padding:12px;margin:8px 0;overflow-wrap:anywhere}.lb-item p{margin:6px 0;white-space:pre-wrap}' +
    '.lb-pil{display:inline-block;padding:2px 10px;border-radius:999px;background:#F6EEDC;color:#7A5200;font-size:12px;font-weight:700}.lb-pil.selesai{background:#E6F4EA;color:#1E6B34}.lb-item img{max-width:100%;border-radius:10px;margin-top:8px}' +
    '#mtoKabar{margin:0 0 12px;text-align:left;font-family:Inter,-apple-system,system-ui,sans-serif}' +
    '.lb-kartu{box-sizing:border-box;margin:0 0 12px;padding:16px;border-radius:18px;background:#fff;color:#1D1D1F;box-shadow:0 2px 14px rgba(0,0,0,.07);overflow-wrap:anywhere}' +
    '.lb-kartu-atas{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:17px;line-height:1.3}' +
    '.lb-kartu-atas span{flex:none;padding:4px 10px;border-radius:99px;background:#FBF0D6;color:#7A5600;font-size:13px;font-weight:700}' +
    '.lb-kartu p{margin:6px 0 12px;font-size:14.5px;line-height:1.45;color:#6E6E73;white-space:pre-wrap}' +
    '.lb-kartu button{display:block;width:100%;min-height:48px;border:0;border-radius:12px;background:#1D1D1F;color:#fff;font:600 15px Inter,-apple-system,system-ui,sans-serif;cursor:pointer}' +
    '#mtoKabar .lb-semua{display:block;width:100%;min-height:44px;border:0;background:none;color:#7A5600;font:600 14px Inter,-apple-system,system-ui,sans-serif;cursor:pointer}' +
    '.lb-obrol{display:flex;flex-direction:column;gap:6px;margin:10px 0}.lb-obrol p{max-width:88%;margin:0;padding:8px 12px;border-radius:14px;background:#F2F0EB;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.lb-obrol .saya{align-self:flex-end;background:#F6EEDC}.lb-obrol .arsip{max-width:100%;font-size:13px;color:#57575C}.lb-obrol small{display:block;margin-bottom:2px;font-size:12px;font-weight:600;color:#57575C}' +
    '.lb-tunggu{margin:8px 0;padding:8px 12px;border-radius:10px;background:#FFF5E0;color:#7A4B00;font-size:14px;font-weight:600}' +
    'dialog.lb .lb-pilih{display:flex;align-items:center;gap:10px;min-height:48px;margin:6px 0;padding:8px 12px;border:1px solid #D8D0C2;border-radius:12px;font-weight:600;cursor:pointer}' +
    '.lb-pilih input{flex:0 0 20px;width:20px;height:20px;margin:0;accent-color:#8C6526}.lb-pilih small{display:block;font-weight:400;font-size:13px;color:#57575C}' +
    'dialog.lb [hidden]{display:none!important}.lb-dua{display:grid;gap:8px;margin-top:12px}.lb-dua .lb-b{width:100%;min-height:48px}';

  /* ---------- Screenshot ---------- */
  function muatPustaka() {
    if (window.html2canvas) return Promise.resolve();
    return new Promise(function (ok, gagal) {
      var s = document.createElement('script');
      s.src = PUSTAKA; s.onload = function () { ok(); }; s.onerror = function () { s.remove(); gagal(new Error('pustaka')); };
      document.head.appendChild(s);
    });
  }
  function potret() {
    var batas = new Promise(function (_, gagal) { setTimeout(function () { gagal(new Error('lama')); }, 12000); });
    return Promise.race([batas, muatPustaka().then(function () {
      var lebar = window.innerWidth, tinggi = window.innerHeight;
      /* Pop-up (dialog modal) kehilangan posisinya di salinan yang dipotret: catat letak aslinya, lalu pasang lagi. */
      var popup = Array.prototype.filter.call(document.querySelectorAll('dialog[open]:not(.lb)'), function (d) { return d.matches(':modal'); });
      popup.forEach(function (d, i) { var r = d.getBoundingClientRect(); d.setAttribute('data-lb-kotak', [i, r.left, r.top, r.width, r.height].join(',')); });
      function bersih() { popup.forEach(function (d) { d.removeAttribute('data-lb-kotak'); }); }
      return window.html2canvas(document.body, {
          x: window.scrollX, y: window.scrollY, width: lebar, height: tinggi, windowWidth: lebar, windowHeight: tinggi,
          scale: Math.min(window.devicePixelRatio || 1, 2, 1600 / lebar), useCORS: true, logging: false,
          backgroundColor: latar(), /* tidak boleh transparan: JPEG mengubahnya jadi hitam */
          ignoreElements: function (e) { return e.id === 'mtoLapor' || (e.classList && e.classList.contains('lb')); },
          onclone: function (d) {
            /* Termasuk sandi yang sedang "Tampilkan" (js/pw.js mengubah tipenya jadi text). */
            d.querySelectorAll('input[type=password],.pw-wrap input,input[autocomplete*=password]').forEach(function (i) { i.value = ''; i.setAttribute('value', ''); });
            d.querySelectorAll('[data-lb-kotak]').forEach(function (x) {
              var k = x.getAttribute('data-lb-kotak').split(',').map(Number);
              x.style.cssText += ';position:fixed;margin:0;inset:auto;left:' + k[1] + 'px;top:' + k[2] + 'px;width:' + k[3] + 'px;height:' + k[4] + 'px;max-width:none;max-height:none;box-sizing:border-box;z-index:' + (2147480000 + k[0]) + ';box-shadow:0 0 0 2000px rgba(0,0,0,.4)';
            });
          }
      }).then(function (c) { bersih(); return c; }, function (e) { bersih(); throw e; });
    })]);
  }
  function latar() {
    var w = [document.body, document.documentElement].map(function (e) { return getComputedStyle(e).backgroundColor; })
      .filter(function (c) { return c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent'; });
    return w[0] || '#ffffff';
  }
  function dariBerkas(berkas) {
    return new Promise(function (ok, gagal) {
      var url = URL.createObjectURL(berkas), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c);
      };
      im.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Berkas itu bukan gambar yang bisa dibaca.')); };
      im.src = url;
    });
  }

  /* ---------- Lembar (dialog) ---------- */
  function tutup() { if (!dlg || dlg.getAttribute('data-kirim')) return; var d = dlg; dlg = null; if (d.open) d.close(); d.remove(); }
  function buka(judul) {
    tutup();
    var d = el('dialog', 'lb'), atas = el('div', 'lb-atas'), isi = el('div');
    d.setAttribute('aria-label', judul);
    atas.append(el('h2', '', judul), btn('lb-b', 'Tutup', tutup));
    d.append(atas, isi);
    d.addEventListener('close', function () { if (dlg !== d) return; if (d.getAttribute('data-kirim')) d.showModal(); else tutup(); });
    d.addEventListener('cancel', function (e) { if (d.getAttribute('data-kirim')) e.preventDefault(); });
    /* Klik di dalam lembar tidak boleh dianggap "klik di luar" oleh menu halaman di belakangnya. */
    d.addEventListener('click', function (e) { e.stopPropagation(); });
    document.body.appendChild(d); d.showModal(); dlg = d;
    return isi;
  }

  function lapor() {
    if (sibuk || dlg) return;
    sibuk = true;
    var gulir = { x: window.scrollX, y: window.scrollY };
    tombol.querySelector('span').textContent = 'Potret…';
    potret().then(null, function () { return null; }).then(function (kanvas) {
      sibuk = false; tombol.querySelector('span').textContent = 'Lapor';
      window.scrollTo(gulir.x, gulir.y);
      formulir(kanvas);
    });
  }

  /* ---------- Satu pintu: bug, kritik / saran, dan (khusus tim admin) alasan calon peserta batal atau peserta berhenti ---------- */
  function tim() { var a = window.MTO_ADMIN; return !!a && ['owner', 'aftersales', 'dealmaker', 'staf'].indexOf(a.peran) >= 0; }
  function pilihJenis(kini) {
    var w = el('div', 'lb-alat'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Yang ingin disampaikan');
    [['bug', 'Bug', function () { tutup(); lapor(); }], ['suara', 'Kritik / saran', function () { formSuara(); }]].concat(tim() ? [['alasan', 'Alasan batal atau berhenti', function () { formAlasan(); }]] : []).forEach(function (x) {
      var b = btn('lb-b', x[1], function () { if (x[0] !== kini) x[2](); }); b.setAttribute('aria-pressed', String(x[0] === kini)); b.setAttribute('data-jenis', x[0]); w.append(b);
    });
    return w;
  }
  /* Saat latihan atau uji coba tampilan lewat fetch, supaya dijawab mode-trial.js dan tidak ada yang tersimpan. */
  function coba() { return !!(window.MTO_TRIAL && window.MTO_TRIAL.aktif && window.MTO_TRIAL.aktif()); }
  function kirimSuara(arg) {
    if (!coba()) return kirim('/rest/v1/rpc/suara_kirim', arg);
    return window.fetch(URL_SB + '/rest/v1/rpc/suara_kirim', { method: 'POST', body: JSON.stringify(arg) }).then(function (x) { return x.json(); });
  }
  function bidang(id, teks, isian) { var l = el('label', '', teks), d = el('div'); isian.id = id; l.htmlFor = id; d.append(l, isian); return d; }
  function pilihan(daftar, kosong) { var s = el('select'); s.append(new Option(kosong, '')); daftar.forEach(function (x) { s.append(new Option(x, x)); }); return s; }
  function tombolSuara(lembar, salah, arg, beres) {
    var b = btn('lb-b lb-utama', 'Kirim', function () {
      var a = arg(); if (!a) return;
      var kunci = function (ya) { if (ya) lembar.setAttribute('data-kirim', '1'); else lembar.removeAttribute('data-kirim'); lembar.querySelectorAll('button,textarea,input,select').forEach(function (e) { e.disabled = ya; }); };
      kunci(true); b.textContent = 'Mengirim…'; salah.textContent = '';
      kirimSuara(a).then(function () { kunci(false); beres(a); }, function (e) { kunci(false); b.textContent = 'Kirim'; salah.textContent = e.message; });
    });
    return b;
  }
  function formSuara() {
    var isi = buka('Kritik atau saran'), lembar = dlg, salah = el('p', 'lb-salah'), jenis = '', teks = el('textarea');
    var dua = el('div', 'lb-alat'), ktg = pilihan(['Pengajar dan pembelajaran', 'Jadwal', 'Pelayanan admin', 'Website', 'Harga dan pembayaran', 'Gaji dan mukafaah', 'Program baru', 'Lainnya'], 'Pilih (boleh dikosongkan)');
    [['kritik', 'Kritik: ada yang kurang baik'], ['saran', 'Saran: ada ide']].forEach(function (x) {
      var b = btn('lb-b', x[1], function () { jenis = x[0]; dua.querySelectorAll('button').forEach(function (z) { z.setAttribute('aria-pressed', String(z === b)); }); }); b.setAttribute('aria-pressed', 'false'); b.setAttribute('data-suara', x[0]); dua.append(b);
    });
    teks.rows = 4; teks.maxLength = 2000; teks.placeholder = 'Ceritakan apa adanya. Satu hal per kiriman.'; salah.setAttribute('role', 'alert');
    isi.append(pilihJenis('suara'), dua, bidang('lbSuaraIsi', 'Isinya', teks), bidang('lbSuaraKtg', 'Tentang apa?', ktg), salah,
      tombolSuara(lembar, salah, function () {
        if (!jenis) { salah.textContent = 'Pilih kritik atau saran dulu.'; return null; }
        if (teks.value.trim().length < 5) { salah.textContent = 'Tulis dulu isinya.'; teks.focus(); return null; }
        return { p_jenis: jenis, p_kategori: ktg.value, p_isi: teks.value.trim() };
      }, function () { var i2 = buka('Terima kasih'); i2.append(el('p', '', coba() ? 'Ini uji coba, jadi tidak terkirim.' : 'Sudah sampai ke Pembina. Tanggapannya bisa dibaca di "Laporan saya".'), btn('lb-b lb-utama', 'Selesai', tutup)); }),
      el('p', 'lb-kecil', 'Nama Anda ikut terkirim, supaya bisa ditanggapi.'));
  }
  var ALASAN = {
    batal: ['Biaya', 'Waktu tidak cocok', 'Masih ragu', 'Menunggu izin keluarga', 'Pilih tempat lain', 'Tidak diketahui', 'Lainnya'],
    berhenti: ['Biaya', 'Waktu tidak cocok', 'Kualitas pengajaran', 'Selesai program', 'Pindah ke tempat lain', 'Masalah teknis', 'Tidak diketahui', 'Lainnya']
  };
  function formAlasan(jenis, nama, rujuk) {
    jenis = jenis || 'berhenti';
    var isi = buka('Alasan batal atau berhenti'), lembar = dlg, salah = el('p', 'lb-salah'), orang = el('input'), ket = el('textarea'), sel = pilihan(ALASAN[jenis], 'Pilih alasannya'), dua = el('div', 'lb-alat');
    [['berhenti', 'Peserta berhenti'], ['batal', 'Calon peserta batal']].forEach(function (x) {
      var b = btn('lb-b', x[1], function () { jenis = x[0]; dua.querySelectorAll('button').forEach(function (z) { z.setAttribute('aria-pressed', String(z === b)); }); sel.textContent = ''; sel.append(new Option('Pilih alasannya', '')); ALASAN[jenis].forEach(function (a) { sel.append(new Option(a, a)); }); });
      b.setAttribute('aria-pressed', String(x[0] === jenis)); dua.append(b);
    });
    orang.type = 'text'; orang.maxLength = 120; orang.value = nama || ''; ket.rows = 3; ket.maxLength = 2000; ket.placeholder = 'Contoh: minta jam malam, pengajarnya penuh.'; salah.setAttribute('role', 'alert');
    isi.append(pilihJenis('alasan'), dua, bidang('lbOrang', 'Nama orangnya', orang), bidang('lbAlasan', 'Alasan utamanya', sel), bidang('lbKet', 'Katanya apa? (boleh kosong)', ket), salah,
      tombolSuara(lembar, salah, function () {
        if (orang.value.trim().length < 2) { salah.textContent = 'Tulis nama orangnya dulu.'; orang.focus(); return null; }
        if (!sel.value) { salah.textContent = 'Pilih alasannya dulu.'; sel.focus(); return null; }
        var a = { p_jenis: jenis, p_kategori: sel.value, p_isi: ket.value.trim(), p_tentang: orang.value.trim() };
        if (rujuk && jenis === 'berhenti' && a.p_tentang === nama) { a.p_email = rujuk.email; a.p_periode = rujuk.periode; } /* dibuka dari daftar: dicocokkan lewat email */
        return a;
      }, function (a) {
        if (!coba()) document.dispatchEvent(new CustomEvent('mto-alasan-tercatat'));
        var i2 = buka('Tercatat'); i2.append(el('p', '', coba() ? 'Ini uji coba, jadi tidak disimpan.' : 'Alasan ' + a.p_tentang + ' sudah tercatat.'), btn('lb-b lb-utama', 'Selesai', tutup), btn('lb-b', 'Catat orang lain', function () { formAlasan(a.p_jenis); }));
      }));
  }

  function formulir(kanvas) {
    var isi = buka('Laporkan bug'), lembar = dlg, asal = kanvas, goresan = [], alat = 'coret', dikirim = false, jalurGambar = null;
    var tampil = el('canvas', 'lb-gbr'), bingkai = el('div'), alatBar = el('div', 'lb-alat'), berkas = el('input');
    var bCoret = btn('lb-b', '🖍 Lingkari', function () { pilih('coret'); }), bTutup = btn('lb-b', '⬛ Tutup data', function () { pilih('tutup'); });
    var bUrung = btn('lb-b', '↶ Urungkan', function () { goresan.pop(); jalurGambar = null; gambar(); });
    var bBuang = btn('lb-b', 'Tanpa gambar', function () { asal = null; goresan = []; jalurGambar = null; siapkan(); });
    var bGanti = btn('lb-b', 'Pilih foto dari HP', function () { berkas.click(); });
    var kosong = el('p', 'lb-kecil'), salah = el('p', 'lb-salah');
    berkas.type = 'file'; berkas.accept = 'image/*'; berkas.hidden = true;
    berkas.addEventListener('change', function () {
      if (!berkas.files[0]) return;
      dariBerkas(berkas.files[0]).then(function (c) { asal = c; goresan = []; jalurGambar = null; salah.textContent = ''; siapkan(); }, function (e) { salah.textContent = e.message; });
      berkas.value = '';
    });
    function pilih(a) { alat = a; bCoret.setAttribute('aria-pressed', a === 'coret'); bTutup.setAttribute('aria-pressed', a === 'tutup'); }
    /* Selagi mengirim: gambar dan tombol dikunci, supaya yang terunggah sama dengan yang terlihat. */
    function kunci(ya) {
      if (ya) lembar.setAttribute('data-kirim', '1'); else lembar.removeAttribute('data-kirim');
      lembar.querySelectorAll('button,textarea').forEach(function (b) { b.disabled = ya; });
      tampil.style.pointerEvents = ya ? 'none' : '';
    }
    function gambar() {
      if (!asal) return;
      var g = tampil.getContext('2d'), tebal = Math.max(4, asal.width / 130);
      g.clearRect(0, 0, tampil.width, tampil.height); g.drawImage(asal, 0, 0);
      goresan.forEach(function (s) {
        var a = s.titik[0], z = s.titik[s.titik.length - 1];
        if (s.alat === 'tutup') { g.fillStyle = '#111'; g.fillRect(Math.min(a[0], z[0]), Math.min(a[1], z[1]), Math.abs(z[0] - a[0]), Math.abs(z[1] - a[1])); return; }
        g.strokeStyle = '#E0211A'; g.lineWidth = tebal; g.lineCap = g.lineJoin = 'round';
        g.beginPath(); g.moveTo(a[0], a[1]); s.titik.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.stroke();
      });
    }
    function siapkan() {
      var ada = !!asal;
      tampil.hidden = bCoret.hidden = bTutup.hidden = bUrung.hidden = bBuang.hidden = !ada;
      kosong.textContent = ada
        ? 'Lingkari bagian yang bermasalah. Bila ada nama, nomor, atau bukti bayar yang tidak perlu dilihat, tutup dulu.'
        : 'Tidak ada gambar. Boleh pilih screenshot dari HP, atau langsung tulis catatan.';
      if (ada) { tampil.width = asal.width; tampil.height = asal.height; gambar(); }
    }
    function posisi(e) { var r = tampil.getBoundingClientRect(); return [(e.clientX - r.left) * tampil.width / r.width, (e.clientY - r.top) * tampil.height / r.height]; }
    var aktif = null;
    tampil.addEventListener('pointerdown', function (e) { e.preventDefault(); tampil.setPointerCapture(e.pointerId); aktif = { alat: alat, titik: [posisi(e)] }; goresan.push(aktif); jalurGambar = null; });
    tampil.addEventListener('pointermove', function (e) { if (aktif) { aktif.titik.push(posisi(e)); gambar(); } });
    tampil.addEventListener('pointerup', function () { aktif = null; });
    tampil.addEventListener('pointercancel', function () { aktif = null; });

    var catatan = el('textarea'), harapan = el('textarea');
    catatan.id = 'lbCatatan'; catatan.rows = 3; catatan.maxLength = 2000; catatan.placeholder = 'Contoh: saya tekan Simpan jurnal, tapi layarnya diam saja.';
    harapan.id = 'lbHarapan'; harapan.rows = 2; harapan.maxLength = 1000; harapan.placeholder = 'Contoh: laporan sesi tersimpan dan muncul di riwayat.';
    var l1 = el('label', '', 'Apa yang terjadi? (wajib)'), l2 = el('label', '', 'Seharusnya bagaimana? (boleh kosong)');
    l1.htmlFor = 'lbCatatan'; l2.htmlFor = 'lbHarapan';

    var bKirim = btn('lb-b lb-utama', 'Kirim laporan', function () {
      if (dikirim) return;
      var teks = catatan.value.trim();
      if (teks.length < 5) { salah.textContent = 'Tulis dulu apa yang terjadi.'; catatan.focus(); return; }
      dikirim = true; aktif = null; kunci(true); bKirim.textContent = 'Mengirim…'; salah.textContent = '';
      var s = sesi();
      var unggah = !asal ? Promise.resolve(null) : jalurGambar ? Promise.resolve(jalurGambar) : new Promise(function (ok, gagal) {
        tampil.toBlob(function (b) {
          if (!b || !s) return gagal(new Error('Gambar tidak bisa disiapkan. Pakai "Tanpa gambar".'));
          var nama = s.user.email.toLowerCase() + '/' + Date.now() + '.jpg';
          kirim('/storage/v1/object/laporan-bug/' + nama.split('/').map(encodeURIComponent).join('/'), b, 'image/jpeg').then(function () { jalurGambar = nama; ok(nama); }, gagal);
        }, 'image/jpeg', 0.85);
      });
      unggah.then(function (gbr) {
        return rpc('lapor_bug_kirim', {
          p_catatan: teks, p_harapan: harapan.value.trim(), p_gambar: gbr,
          p_halaman: location.pathname + location.hash.split(/[?&=]/)[0], /* tanpa parameter: bisa berisi token */
          p_info: { perangkat: navigator.userAgent, layar: window.innerWidth + 'x' + window.innerHeight, tampilan: document.body.getAttribute('data-tampilan') || '', latihan: !!(window.MTO_TRIAL && window.MTO_TRIAL.latihan()), galat: galat }
        });
      }).then(function (id) {
        kunci(false);
        var i2 = buka('Terima kasih');
        i2.append(el('p', '', 'Laporan nomor ' + id + ' sudah terkirim. Balasan dan statusnya bisa dilihat di "Laporan saya".'), btn('lb-b lb-utama', 'Selesai', tutup));
      }, function (e) { dikirim = false; kunci(false); bKirim.textContent = 'Kirim laporan'; salah.textContent = e.message; });
    });

    var bDaftar = btn('lb-b', titik && !titik.hidden ? '🔴 Ada kabar baru · Laporan saya' : 'Laporan saya', daftar);
    alatBar.append(bCoret, bTutup, bUrung, bBuang, bGanti);
    bingkai.append(tampil);
    isi.append(pilihJenis('bug'), bDaftar, kosong, bingkai, alatBar, berkas, l1, catatan, l2, harapan, salah, bKirim,
      el('p', 'lb-kecil', 'Yang ikut terkirim: akun Anda, nama halaman, jenis HP/browser, dan pesan kesalahan program.'));
    pilih('coret'); siapkan();
  }

  /* ---------- Kartu pemberitahuan: pertanyaan balik, laporan baru (Owner), dan kabar laporan (pelapor), ditumpuk ke bawah ---------- */
  function kunciTanya(l) { return l.id + '|' + (l.tanya_at || '') + '|' + l.pertanyaan; }
  var tanya = [], kabar = [], terjawab = {}; /* jawaban yang baru terkirim: balasan server yang telat tidak boleh memunculkannya lagi */
  var MAKS_KARTU = 3; /* sisanya lewat "Lihat semua", supaya isi halaman tidak terdorong jauh */
  function saya() { var s = sesi(); return s ? s.user.email.toLowerCase() : ''; }
  /* Laporan sendiri yang ditanyakan balik, lalu laporan orang lain yang pertanyaannya ditujukan ke saya (d.tugas). */
  function perluJawab(d) {
    var e = saya();
    return d.laporan.filter(function (l) { return l.email === e && l.untuk_saya !== false && l.pertanyaan && !l.jawaban && (l.status === 'baru' || l.status === 'dikerjakan'); })
      .concat((d.tugas || []).map(function (l) { l.orang = true; return l; }))
      .filter(function (l) { return !terjawab[kunciTanya(l)]; });
  }
  /* Yang sudah dibaca diingat di perangkat ini. Kuncinya berubah bila status atau balasan berubah, jadi kartunya muncul lagi. */
  function kunciBaca() { return 'mto_kabar_baca:' + saya(); }
  function sudahBaca() { try { return JSON.parse(localStorage.getItem(kunciBaca())) || []; } catch (e) { return []; } }
  function tandai(k) {
    var a = sudahBaca(); a.push(k);
    try { localStorage.setItem(kunciBaca(), JSON.stringify(a.slice(-200))); } catch (e) { /* abaikan */ }
    kabar = kabar.filter(function (x) { return x.kunci !== k; }); pasangKartu();
  }
  function susunKabar(d) {
    var e = saya(), baca = sudahBaca(), batas = Date.now() - 14 * 86400000, baru = [], jawaban = [];
    d.laporan.forEach(function (l) {
      if (d.owner && l.email !== e && l.status === 'baru') baru.push({ kunci: l.id + '|baru', jenis: 'baru', l: l });
      else if (l.email === e && (l.balasan || l.status === 'selesai' || l.status === 'bukan_bug') && Date.parse(l.diubah_at) > batas)
        jawaban.push({ kunci: l.id + '|' + l.status + '|' + (l.balasan || ''), jenis: 'kabar', l: l });
    });
    return baru.concat(jawaban).filter(function (x) { return baca.indexOf(x.kunci) < 0; });
  }
  function ringkas(t) { t = String(t || ''); return t.length > 140 ? t.slice(0, 139) + '…' : t; }
  function buatKartu(x) {
    var l = x.l, k = el('section', 'lb-kartu'), atas = el('div', 'lb-kartu-atas'), judul, isi, tombolKartu;
    if (x.jenis === 'tanya') {
      judul = l.orang ? 'Pertanyaan untuk Anda, soal laporan ' + l.nama : 'Pertanyaan soal laporan Anda'; isi = l.pertanyaan;
      tombolKartu = btn('lb-jawab', 'Baca dan jawab', function () { jawab(l); });
    } else if (x.jenis === 'baru') {
      judul = 'Laporan baru dari ' + (l.nama || l.email); isi = ringkas(l.catatan);
      tombolKartu = btn('', 'Buka laporan', function () { tandai(x.kunci); daftar(); });
    } else {
      judul = l.status === 'selesai' ? 'Laporan Anda sudah diperbaiki' : l.status === 'dikerjakan' ? 'Laporan Anda sedang dikerjakan' : 'Jawaban untuk laporan Anda';
      isi = (l.balasan || 'Muat ulang halaman, lalu periksa lagi.') + '\n\nLaporan Anda: ' + ringkas(l.catatan);
      tombolKartu = btn('', 'Sudah saya baca', function () { tandai(x.kunci); });
    }
    atas.append(el('b', '', judul), el('span', '', '#' + l.id));
    k.append(atas, el('p', '', isi), tombolKartu);
    return k;
  }
  function tampak(e) { return !!e && !e.hidden && e.getClientRects().length > 0; }
  /* Tempatnya: pengajar di bawah kartu Konfirmasi jadwal, tim dan admin di bawah kartu / strip absen, selain itu di atas isi halaman. */
  function tempat() {
    var sesudah = ['#gkApp .gk-kj-tempat', '#tsHalaman .ts-absen', '#tsHalaman .ts-sesi', '#tsStrip', '#gkApp .gk-alat'];
    for (var i = 0; i < sesudah.length; i++) { var e = document.querySelector(sesudah[i]); if (e && (i === 0 ? tampak(e.parentElement) : tampak(e))) return { e: e, sesudah: true }; }
    var atas = ['#gkApp', 'main'];
    for (var j = 0; j < atas.length; j++) { var f = document.querySelector(atas[j]); if (tampak(f)) return { e: f, sesudah: false }; }
    return { e: document.body, sesudah: false };
  }
  function pasangKartu() {
    var wadah = document.getElementById('mtoKabar');
    var semua = tanya.map(function (l) { return { kunci: 't|' + kunciTanya(l), jenis: 'tanya', l: l }; }).concat(kabar);
    if (!semua.length || (latihan() && !adaContoh())) { if (wadah) wadah.remove(); return; }
    var tanda = semua.map(function (x) { return x.kunci; }).join('~');
    if (!wadah || wadah.mtoTanda !== tanda) {
      if (wadah) wadah.remove();
      wadah = el('div'); wadah.id = 'mtoKabar'; wadah.mtoTanda = tanda; wadah.setAttribute('role', 'status');
      semua.slice(0, MAKS_KARTU).forEach(function (x) { wadah.append(buatKartu(x)); });
      if (semua.length > MAKS_KARTU) wadah.append(btn('lb-semua', 'Lihat semua laporan (' + (semua.length - MAKS_KARTU) + ' lagi)', daftar));
    }
    var t = tempat();
    if (t.sesudah) { if (wadah.previousElementSibling !== t.e) t.e.after(wadah); }
    else if (t.e.firstElementChild !== wadah) t.e.prepend(wadah);
  }
  /* Gelembung percakapan. Semua teks lewat textContent. */
  function obrolan(pesan) {
    var w = el('div', 'lb-obrol');
    (pesan || []).forEach(function (m) {
      var p = el('p', m.jenis === 'arsip' ? 'arsip' : m.saya ? 'saya' : ''), isi = m.isi;
      var siapa = m.jenis === 'arsip' ? 'Tanya jawab sebelumnya' : (m.saya ? 'Anda' : m.dari || 'Pembina') + (m.ke ? ' → ' + m.ke : '') + ' · ' + jam(m.at);
      if (m.jenis === 'teruskan') isi = 'Tidak tahu, diteruskan ke ' + m.ke + '.' + (isi ? '\n' + isi : '');
      if (m.jenis === 'tidak_tahu') isi = 'Tidak tahu.' + (isi ? '\n' + isi : '');
      p.append(el('small', '', siapa), document.createTextNode(isi)); w.append(p);
    });
    return w;
  }
  function jam(t) { return new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  function daftarPilih(nama, daftar) {
    var w = el('div'); w.setAttribute('role', 'radiogroup'); w.setAttribute('aria-label', nama);
    daftar.forEach(function (o) {
      var l = el('label', 'lb-pilih'), i = el('input'), t = el('span', '', o.judul); i.type = 'radio'; i.name = 'lbKe'; i.value = o.nilai;
      if (o.ket) t.append(el('small', '', o.ket));
      l.append(i, t); w.append(l);
    });
    return w;
  }
  /* Pilihan orang: pelapor dan petugas sebagai tombol, pengajar lain sebagai daftar. Mengembalikan { e, nilai() }; nilai null = belum memilih. */
  function pilihOrang(tujuan, akhir) {
    var w = el('div'), lain = tujuan.filter(function (t) { return t.jenis === 'pengajar'; }), LAIN = '*pengajar';
    var pil = tujuan.filter(function (t) { return t.jenis !== 'pengajar'; }).map(function (t) { return { nilai: t.email, judul: t.nama, ket: t.jenis === 'pelapor' ? 'Yang melapor' : 'Urusan ' + t.urusan }; });
    if (lain.length) pil.push({ nilai: LAIN, judul: 'Pengajar lain', ket: 'Pilih namanya' });
    var radio = daftarPilih('Pilih orang', pil.concat(akhir || [])), sel = el('select'); sel.hidden = true; sel.setAttribute('aria-label', 'Nama pengajar');
    sel.append(new Option('Pilih pengajar', '')); lain.forEach(function (t) { sel.append(new Option(t.nama, t.email)); });
    radio.addEventListener('change', function (e) { sel.hidden = e.target.value !== LAIN; if (!sel.hidden) sel.focus(); });
    w.append(radio, sel);
    return { e: w, nilai: function () { var c = radio.querySelector('input:checked'); return !c ? null : c.value !== LAIN ? c.value : sel.value || null; } };
  }
  /* Kirim sekali saja: selama mengirim semua tombol di lembar dikunci dan lembar tidak bisa ditutup. */
  function kirimDari(lembar, tombolnya, salah, nama, arg, beres) {
    var teks = tombolnya.textContent, kunci = function (ya) {
      if (ya) lembar.setAttribute('data-kirim', '1'); else lembar.removeAttribute('data-kirim');
      lembar.querySelectorAll('button,textarea,input,select').forEach(function (b) { b.disabled = ya; });
    };
    salah.textContent = ''; kunci(true); tombolnya.textContent = 'Mengirim…';
    rpc(nama, arg).then(function () { kunci(false); tombolnya.textContent = teks; beres(); },
      function (e) { kunci(false); tombolnya.textContent = teks; salah.textContent = e.message; cekLagi = 0; });
  }
  function selesaiJawab(l, kalimat) {
    terjawab[kunciTanya(l)] = 1;
    tanya = tanya.filter(function (x) { return kunciTanya(x) !== kunciTanya(l); }); pasangKartu();
    var isi = buka('Terima kasih');
    isi.append(el('p', '', kalimat), btn('lb-b lb-utama', 'Selesai', tutup));
  }

  function jawab(l, teksAwal) {
    var isi = buka('Jawab pertanyaan'), isian = el('textarea'), salah = el('p', 'lb-salah'), label = el('label', '', 'Jawaban Anda'), lembar = dlg, dua = el('div', 'lb-dua');
    isian.id = 'lbJawab'; label.htmlFor = 'lbJawab'; isian.rows = 4; isian.maxLength = 1000; isian.value = teksAwal || ''; salah.setAttribute('role', 'alert');
    var kirimJawab = btn('lb-b lb-utama', 'Kirim jawaban', function () {
      var teks = isian.value.trim();
      if (teks.length < 2) { salah.textContent = 'Tulis dulu jawabannya. Kalau tidak tahu, tekan "Saya tidak tahu".'; isian.focus(); return; }
      kirimDari(lembar, kirimJawab, salah, 'lapor_bug_jawab', { p_id: l.id, p_jawaban: teks, p_pertanyaan: l.pertanyaan },
        function () { selesaiJawab(l, 'Jawaban sudah terkirim. Perbaikannya kami lanjutkan.'); });
    });
    var tidak = btn('lb-b', 'Saya tidak tahu', function () {
      var teks = isian.value.trim(); salah.textContent = ''; tidak.disabled = true;
      rpc('lapor_bug_tujuan', { p_id: l.id }).then(function (d) { if (dlg === lembar) tidakTahu(l, d, teks); },
        function (e) { tidak.disabled = false; salah.textContent = e.message; cekLagi = 0; });
    });
    isi.append(el('p', 'lb-kecil', (l.orang ? 'Laporan ' + l.nama : 'Laporan Anda') + ' (#' + l.id + '): ' + l.catatan));
    if (l.orang && l.harapan) isi.append(el('p', 'lb-kecil', 'Seharusnya: ' + l.harapan));
    if (l.orang && l.ada_gambar) isi.append(el('p', 'lb-kecil', 'Laporan ini punya gambar, tetapi hanya Pembina yang bisa melihatnya.'));
    isi.append(obrolan(l.pesan));
    if (!(l.pesan || []).some(function (m) { return m.jenis === 'tanya' && m.isi === l.pertanyaan; })) isi.append(el('p', '', 'Pertanyaannya: ' + l.pertanyaan));
    dua.append(kirimJawab, tidak); isi.append(label, isian, salah, dua);
  }

  function tidakTahu(l, tujuan, teks) {
    var isi = buka('Siapa yang mungkin tahu?'), lembar = dlg, salah = el('p', 'lb-salah'), label = el('label', '', 'Keterangan (boleh kosong)'), isian = el('textarea'), dua = el('div', 'lb-dua');
    isian.id = 'lbCat'; label.htmlFor = 'lbCat'; isian.rows = 2; isian.maxLength = 1000; isian.value = teks; salah.setAttribute('role', 'alert');
    var pil = pilihOrang(tujuan, [{ nilai: '', judul: 'Saya tidak tahu siapa', ket: 'Kembalikan ke Pembina' }]);
    var kirimB = btn('lb-b lb-utama', 'Kirim', function () {
      var ke = pil.nilai();
      if (ke === null) { salah.textContent = 'Pilih dulu salah satu.'; return; }
      var nama = (tujuan.filter(function (t) { return t.email === ke; })[0] || {}).nama;
      kirimDari(lembar, kirimB, salah, 'lapor_bug_tidak_tahu', { p_id: l.id, p_ke: ke, p_catatan: isian.value.trim(), p_pertanyaan: l.pertanyaan },
        function () { selesaiJawab(l, nama ? 'Pertanyaannya sudah diteruskan ke ' + nama + '.' : 'Pertanyaannya sudah dikembalikan ke Pembina.'); });
    });
    dua.append(kirimB, btn('lb-b', 'Kembali', function () { jawab(l, isian.value); }));
    isi.append(el('p', 'lb-kecil', 'Tidak apa-apa. Orang yang Anda pilih akan membaca isi laporan ini, pertanyaannya, dan keterangan Anda.'), pil.e, label, isian, salah, dua);
  }

  /* Pembina bertanya: ke pelapor, ke petugas, atau ke pengajar lain. */
  function tanyakan(l) {
    var isi = buka('Tanya soal laporan #' + l.id), lembar = dlg, muat = el('p', 'lb-kecil', 'Memuat…');
    isi.append(el('p', 'lb-kecil', 'Laporan ' + (l.nama || l.email) + ': ' + l.catatan), muat);
    rpc('lapor_bug_tujuan', { p_id: l.id }).then(function (tujuan) {
      if (dlg !== lembar) return;
      var pil = pilihOrang(tujuan), salah = el('p', 'lb-salah'), label = el('label', '', 'Pertanyaan'), isian = el('textarea');
      muat.remove(); isian.id = 'lbTanya'; label.htmlFor = 'lbTanya'; isian.rows = 3; isian.maxLength = 1000; salah.setAttribute('role', 'alert');
      isian.placeholder = 'Contoh: Apakah murid ini masih belajar di periode sekarang? Sejak tanggal berapa?';
      var b = btn('lb-b lb-utama', 'Kirim pertanyaan', function () {
        var ke = pil.nilai(), teks = isian.value.trim();
        if (!ke) { salah.textContent = 'Pilih dulu siapa yang ditanya.'; return; }
        if (teks.length < 5) { salah.textContent = 'Tulis dulu pertanyaannya.'; isian.focus(); return; }
        kirimDari(lembar, b, salah, 'lapor_bug_tanya', { p_id: l.id, p_ke: ke, p_teks: teks }, daftar);
      });
      if (l.menunggu) isi.append(el('p', 'lb-tunggu', 'Masih menunggu jawaban ' + l.menunggu + '. Pertanyaan baru akan menggantikannya.'));
      isi.append(pil.e, label, isian, salah, b);
    }, function (e) { muat.className = 'lb-salah'; muat.textContent = e.message; });
  }

  /* ---------- Daftar laporan ---------- */
  function kunciLihat() { var s = sesi(); return 'mto_lapor_lihat:' + (s ? s.user.email : ''); }
  function terbaru(d) {
    return d.laporan.reduce(function (m, l) { var w = d.owner ? l.dibuat_at : (l.balasan || l.status !== 'baru' ? l.diubah_at : ''); return w > m ? w : m; }, '');
  }
  function daftar() {
    var isi = buka('Laporan'), wadah = el('div');
    isi.append(btn('lb-b', '+ Lapor baru', function () { tutup(); lapor(); }), wadah);
    wadah.append(el('p', 'lb-kecil', 'Memuat…'));
    rpc('lapor_bug_daftar').then(function (d) {
      wadah.textContent = '';
      try { localStorage.setItem(kunciLihat(), terbaru(d)); } catch (e) { /* abaikan */ }
      if (titik) titik.hidden = true;
      tanya = perluJawab(d); kabar = susunKabar(d); pasangKartu();
      wadah.append(el('p', 'lb-kecil', d.owner ? 'Semua laporan (yang belum selesai di atas).' : 'Laporan yang Anda kirim.'));
      tanya.filter(function (l) { return l.orang; }).forEach(function (l) {
        var k = el('div', 'lb-item'); k.append(el('span', 'lb-pil', 'Perlu jawaban Anda'), el('p', 'lb-kecil', 'Laporan ' + l.nama + ' (#' + l.id + '): ' + l.catatan), el('p', '', l.pertanyaan), btn('lb-b lb-utama', 'Baca dan jawab', function () { jawab(l); }));
        wadah.prepend(k);
      });
      if (!d.laporan.length) wadah.append(el('p', '', 'Belum ada laporan.'));
      d.laporan.forEach(function (l) { wadah.append(kartu(l, d.owner)); });
      if (!d.owner && !latihan()) muatSuara(wadah);
    }, function (e) { wadah.textContent = ''; wadah.append(el('p', 'lb-salah', e.message)); });
  }
  var STATUS_SUARA = { baru: 'Sudah diterima', ditindak: 'Sedang dikerjakan', selesai: 'Sudah selesai', tidak: 'Tidak diambil' };
  function muatSuara(wadah) {
    rpc('suara_saya').then(function (s) {
      if (!s || !s.length || !wadah.isConnected) return;
      wadah.append(el('p', 'lb-kecil', 'Kritik, saran, dan alasan yang Anda kirim.'));
      s.forEach(function (x) { var k = el('div', 'lb-item'), c = x.jenis === 'batal' || x.jenis === 'berhenti'; k.append(el('span', 'lb-pil ' + x.status, c ? 'Tercatat' : STATUS_SUARA[x.status]), el('div', 'lb-kecil', { kritik: 'Kritik', saran: 'Saran', batal: 'Calon batal', berhenti: 'Berhenti' }[x.jenis] + ' · ' + jam(x.dibuat_at)), el('p', '', [x.tentang, c ? x.kategori : '', x.isi].filter(Boolean).join('. '))); if (x.tindak) k.append(el('p', '', 'Tanggapan: ' + x.tindak)); wadah.append(k); });
    }, function () { /* daftar bug tetap tampil */ });
  }
  function kartu(l, owner) {
    var k = el('div', 'lb-item'), waktu = jam(l.dibuat_at);
    k.append(el('span', 'lb-pil ' + l.status, STATUS[l.status] || l.status), el('div', 'lb-kecil', '#' + l.id + ' · ' + waktu + ' · ' + l.halaman + (owner ? ' · ' + (l.nama || l.email) + ' (' + l.peran + ')' : '')), el('p', '', l.catatan));
    if (l.harapan) k.append(el('p', 'lb-kecil', 'Seharusnya: ' + l.harapan));
    if (l.balasan && !owner) k.append(el('p', '', 'Balasan: ' + l.balasan));
    if ((l.pesan || []).length) k.append(obrolan(l.pesan));
    if (tanya.some(function (x) { return kunciTanya(x) === kunciTanya(l); })) k.append(btn('lb-b lb-utama', 'Jawab', function () { jawab(l); }));
    else if (l.menunggu) k.append(el('p', 'lb-tunggu', (owner ? 'Menunggu jawaban ' + l.menunggu + ' sejak ' + jam(l.tanya_at) : 'Sedang ditanyakan ke ' + l.menunggu)));
    if (owner && (l.status === 'baru' || l.status === 'dikerjakan')) k.append(btn('lb-b', l.menunggu ? 'Tanya lagi / tanya orang lain' : 'Tanya seseorang', function () { tanyakan(l); }));
    if (l.gambar) {
      var bg = btn('lb-b', 'Lihat gambar', function () {
        bg.disabled = true;
        kirim('/storage/v1/object/sign/laporan-bug/' + l.gambar.split('/').map(encodeURIComponent).join('/'), { expiresIn: 600 }).then(function (x) {
          var im = el('img'); im.alt = 'Screenshot laporan ' + l.id; im.src = URL_SB + '/storage/v1' + x.signedURL; bg.replaceWith(im);
        }, function (e) { bg.disabled = false; bg.textContent = e.message; });
      });
      k.append(bg);
    }
    if (owner) {
      var info = l.info || {};
      k.append(el('p', 'lb-kecil', [info.layar, info.perangkat].concat(info.galat || []).filter(Boolean).join('\n')));
      var pilih = el('select'), balas = el('textarea'), simpan = btn('lb-b', 'Simpan', function () {
        simpan.disabled = true;
        rpc('lapor_bug_ubah', { p_id: l.id, p_status: pilih.value, p_balasan: balas.value }).then(function () { simpan.disabled = false; simpan.textContent = 'Tersimpan ✓'; }, function (e) { simpan.disabled = false; simpan.textContent = e.message; });
      });
      Object.keys(STATUS).forEach(function (s) { var o = el('option', '', STATUS[s]); o.value = s; pilih.append(o); });
      pilih.value = l.status; pilih.setAttribute('aria-label', 'Status'); balas.rows = 2; balas.value = l.balasan; balas.placeholder = 'Balasan untuk pelapor'; balas.setAttribute('aria-label', 'Balasan');
      k.append(pilih, balas, simpan);
    }
    return k;
  }

  /* ---------- Tombol di tepi kanan: bisa digeser naik-turun bila menutupi sesuatu ---------- */
  function letak(y) {
    var t = Math.min(Math.max(80, y), window.innerHeight - 150);
    tombol.style.top = Math.max(8, t) + 'px';
  }
  function buatTombol() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    tombol = btn('', '');
    tombol.id = 'mtoLapor'; tombol.setAttribute('aria-label', 'Lapor bug, kritik, atau saran');
    titik = el('i'); titik.hidden = true;
    var ikon = el('b', '', '🐞'); ikon.setAttribute('aria-hidden', 'true');
    tombol.append(titik, ikon, el('span', '', 'Lapor'));
    var mulaiY = 0, awal = 0, geser = false, y = null;
    try { y = Number(localStorage.getItem('mto_lapor_y')) || null; } catch (e) { /* abaikan */ }
    tombol.addEventListener('pointerdown', function (e) { e.stopPropagation(); mulaiY = e.clientY; awal = tombol.getBoundingClientRect().top; geser = false; tombol.setPointerCapture(e.pointerId); });
    tombol.addEventListener('pointermove', function (e) { if (!tombol.hasPointerCapture(e.pointerId)) return; if (Math.abs(e.clientY - mulaiY) > 8) geser = true; if (geser) letak(awal + e.clientY - mulaiY); });
    tombol.addEventListener('pointerup', function () { if (geser) { y = tombol.getBoundingClientRect().top; try { localStorage.setItem('mto_lapor_y', String(Math.round(y))); } catch (e) { /* abaikan */ } } });
    tombol.addEventListener('click', function (e) {
      e.stopPropagation();
      if (geser) { geser = false; return; }
      lapor();
    });
    document.body.appendChild(tombol);
    letak(y || window.innerHeight * 0.62);
    window.addEventListener('resize', function () { letak(y || window.innerHeight * 0.62); });
  }

  var cekLagi = 0, sedangCek = false, akun = '', modeLatihan = 0, giliran = 0;
  function periksa() {
    var s = sesi();
    if (!s) { if (tombol) tombol.hidden = true, tombol.style.display = 'none'; tanya = []; kabar = []; pasangKartu(); akun = ''; return; }
    if (!tombol) buatTombol();
    tombol.hidden = false; tombol.style.display = '';
    /* Dialog halaman (form, panel) menutup semua di belakangnya: tombol ikut pindah ke dalamnya supaya bug di situ bisa dilaporkan. */
    var buka_ = Array.prototype.filter.call(document.querySelectorAll('dialog[open]'), function (d) { return !d.classList.contains('lb') && !d.classList.contains('tur') && d.matches(':modal'); });
    var rumah = buka_.length ? buka_[buka_.length - 1] : document.body;
    if (buka_.length > 1) rumah = buka_.filter(function (d) { var r = d.getBoundingClientRect(); return d.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })[0] || rumah;
    if (tombol.parentNode !== rumah) rumah.appendChild(tombol);
    /* Token yang sudah lewat waktu pasti ditolak (401): tunggu Supabase menyegarkannya, jangan bertanya dulu. */
    if (akun !== s.user.email) { akun = s.user.email; cekLagi = 0; tanya = []; kabar = []; giliran++; }
    var mode = latihan() ? (adaContoh() ? 2 : 1) : 0;
    if (mode !== modeLatihan) { modeLatihan = mode; cekLagi = 0; tanya = []; kabar = []; giliran++; }   /* masuk/keluar latihan: data contoh dan data asli tidak boleh tercampur */
    pasangKartu();
    if (modeLatihan === 1) return;
    /* Diperiksa lagi tiap menit supaya pertanyaan baru muncul tanpa memuat ulang halaman. */
    if (!sedangCek && !document.hidden && Date.now() >= cekLagi && !(s.expires_at && s.expires_at * 1000 < Date.now() + 5000)) {
      sedangCek = true; var g = giliran;
      rpc('lapor_bug_daftar').then(function (d) {
        sedangCek = false; if (g !== giliran) return;   /* akun atau latihan berganti selagi menunggu: jawaban ini bukan untuk layar sekarang */
        cekLagi = Date.now() + 60000;
        tanya = perluJawab(d); kabar = susunKabar(d); pasangKartu();
        var lihat = ''; try { lihat = localStorage.getItem(kunciLihat()) || ''; } catch (e) { /* abaikan */ }
        titik.hidden = !(terbaru(d) > lihat);
        /* Dibuka dari notifikasi Owner. */
        var q = new URLSearchParams(location.search);
        if (q.get('laporan') !== '1' || dlg) return;
        q.delete('laporan'); q = q.toString();
        history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
        daftar();
      }, function () { sedangCek = false; cekLagi = Date.now() + 15000; /* token lama atau internet putus: coba lagi */ });
    }
  }
  /* muat: dipakai latihan saat soalnya berganti. */
  window.MTO_LAPOR = { daftar: daftar, alasan: function (jenis, nama, rujuk) { if (tim()) formAlasan(jenis, nama, rujuk); }, muat: function () { if (!modeLatihan) return; tutup(); terjawab = {}; tanya = []; kabar = []; cekLagi = 0; giliran++; } };
  function mulai() { periksa(); setInterval(periksa, 800); }
  if (document.body) mulai(); else document.addEventListener('DOMContentLoaded', mulai);
})();
