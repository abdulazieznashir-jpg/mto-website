/* Mesin latihan praktik per halaman: dipandu (tombol disorot), lalu dicoba sendiri dan dinilai.
 * Isi soal ada di berkas halaman (mis. js/latihan-hrd.js) lewat MTO_LATIHAN.pasang(...).
 * Selama latihan, js/mode-trial.js meminta data ke MTO_CONTOH.data(): yang tampil data karangan dan tidak ada yang tersimpan.
 * WAJIB dimuat sesudah mode-trial.js dan sebelum pustaka Supabase. */
(function () {
  'use strict';
  if (window.MTO_LATIHAN || window.MTO_CONTOH) return;
  var KUNCI = 'mto_lat', CFG = null, soal = null, mandiri = false, dunia = null, catatan = [];
  function T() { return window.MTO_TRIAL; }
  function ambil(st, k) { try { return st.getItem(k) || ''; } catch (e) { return ''; } }
  function simpan(st, k, v) { try { if (v == null) st.removeItem(k); else st.setItem(k, v); } catch (e) { /* abaikan */ } }
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function tombol(cls, teks, fn) { var b = el('button', cls, teks); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function tebal(e, t) { e.textContent = ''; String(t).split('**').forEach(function (s, i) { e.appendChild(i % 2 ? el('b', null, s) : document.createTextNode(s)); }); }
  function terlihat(e) { return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }
  /* Elemen pertama yang terlihat dan memuat teks "isi". */
  function cari(sel, isi) {
    var a = document.querySelectorAll(sel);
    for (var i = 0; i < a.length; i++) if (terlihat(a[i]) && (!isi || a[i].textContent.toLowerCase().indexOf(String(isi).toLowerCase()) >= 0)) return a[i];
    return null;
  }
  function selesai(id) { return !!ambil(localStorage, KUNCI + ':' + CFG.kunci + ':' + id); }
  function tandai(id) { simpan(localStorage, KUNCI + ':' + CFG.kunci + ':' + id, '1'); }
  function daftarSoal() { return CFG.soal.filter(function (s) { return !s.tampilJika || s.tampilJika(); }); }

  /* ---------- Data karangan ---------- */
  window.MTO_CONTOH = {
    data: function (fn, args) {
      if (!soal) return null;
      catatan.push({ f: fn, a: args || {} });
      var h = CFG.jawab(dunia, fn, args || {});
      return h === undefined ? null : h;
    },
    target: function () { return !!(soal && soal.target); }, /* kartu target tampil hanya pada latihannya */
    tampil: function () { return !!soal; }, aktif: function () { return !!soal; },
    daftar: [], jumlah: function () { return 0; }, mulai: function () {}
  };

  /* ---------- Tampilan ---------- */
  function gaya() {
    if (document.getElementById('latGaya')) return;
    var s = el('style'); s.id = 'latGaya';
    s.textContent =
      'dialog.lat{box-sizing:border-box;width:min(560px,calc(100vw - 20px));max-height:90vh;margin:auto;padding:0;border:0;border-radius:18px;background:#fff;color:#1D1D1F;overflow:auto;font:15px/1.45 Inter,-apple-system,system-ui,sans-serif}' +
      'dialog.lat::backdrop{background:rgba(0,0,0,.45)}.lat-isi{padding:16px;display:grid;gap:10px}.lat h2{margin:0;font-size:19px}.lat h3{margin:6px 0 0;font-size:14px;color:#6e6e73}.lat p{margin:0}' +
      'dialog.lat button,#latKartu button{font:600 14px/1.25 Inter,-apple-system,system-ui,sans-serif;min-height:44px;cursor:pointer;border-radius:12px;border:1px solid #d2d2d7;background:#fff;color:#1D1D1F;padding:8px 12px;margin:0;width:auto}' +
      'dialog.lat button.lat-utama,#latKartu button.lat-utama{background:#1D1D1F;border-color:#1D1D1F;color:#fff}' +
      'dialog.lat button.lat-item{width:100%;text-align:left}.lat-baris{display:flex;gap:8px;flex-wrap:wrap}.lat-baris>button{flex:1}' +
      '#latKartu{position:fixed;left:8px;right:8px;box-sizing:border-box;z-index:2147482500;max-width:440px;margin:0 auto;background:#fff;color:#1D1D1F;border:3px solid #FFC93C;border-radius:18px;box-shadow:0 8px 28px rgba(0,0,0,.25);padding:12px 14px;font:15px/1.45 Inter,-apple-system,system-ui,sans-serif;text-align:left;max-height:42vh;overflow:auto}' +
      '#latKartu.bawah{bottom:calc(8px + env(safe-area-inset-bottom))}#latKartu.atas{top:calc(8px + env(safe-area-inset-top))}' +
      '#latKartu p{margin:0 0 8px}#latKartu .lat-kecil{font-size:13px;color:#6e6e73;margin:0 0 2px}#latKartu .lat-pesan{padding:8px 10px;border-radius:10px;background:#FDE8E7;color:#A61B1B}#latKartu .lat-pesan.baik{background:#E3F5EA;color:#11683A}#latKartu [hidden]{display:none!important}' +
      '.lat-target{outline:4px solid #FFC93C!important;outline-offset:2px;animation:latDenyut 1.2s infinite}@keyframes latDenyut{50%{outline-color:#FF8A00}}@media (prefers-reduced-motion:reduce){.lat-target{animation:none}}' +
      'body.lat-ada::after{content:"";display:block;height:45vh}' +
      '.lat-buka{font:600 14px Inter,-apple-system,system-ui,sans-serif;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid #1D1D1F;background:#fff;color:#1D1D1F;cursor:pointer;margin-right:8px}';
    document.head.appendChild(s);
  }
  var dlg = null;
  function tutup() { if (dlg) { var d = dlg; dlg = null; if (d.open) d.close(); d.remove(); } }
  function layar(judul, teksTutup, saatTutup) {
    gaya(); tutup();
    var d = el('dialog', 'lat'), isi = el('div', 'lat-isi'); d.appendChild(isi); document.body.appendChild(d); dlg = d;
    d.addEventListener('close', function () { if (dlg !== d) return; tutup(); if (saatTutup) saatTutup(); });
    var atas = el('div', 'lat-baris');
    atas.appendChild(tombol('', teksTutup || 'Tutup', function () { tutup(); if (saatTutup) saatTutup(); }));
    isi.append(atas, el('h2', null, judul));
    d.showModal();
    return isi;
  }
  function beranda() {
    var ly = daftarSoal(), n = ly.filter(function (s) { return selesai(s.id); }).length;
    var isi = layar('Panduan: praktik ' + CFG.nama), lalu = '';
    isi.appendChild(el('p', null, n + ' dari ' + ly.length + ' praktik selesai. Orangnya karangan, tidak ada yang tersimpan.'));
    var berikut = ly.filter(function (s) { return !selesai(s.id); })[0];
    if (berikut) isi.appendChild(tombol('lat-utama', 'Mulai: ' + berikut.judul, function () { mulai(berikut); }));
    ly.forEach(function (s) {
      if (s.bab !== lalu) { lalu = s.bab; isi.appendChild(el('h3', null, s.bab)); }
      isi.appendChild(tombol('lat-item', (selesai(s.id) ? '✓ ' : '') + s.judul, function () { mulai(s); }));
    });
  }
  function mulai(s, sendiri) {
    var t = T(); if (!t) return;
    if (CFG.sebelumMulai && !soal) CFG.sebelumMulai();
    t.nyalakan(); t.bersih();
    simpan(sessionStorage, KUNCI, CFG.kunci + '|' + s.id + '|' + (sendiri ? 'sendiri' : 'pandu'));
    location.reload();   // supaya halaman mengambil data karangan sejak awal
  }
  function akhiri() { simpan(sessionStorage, KUNCI, null); var t = T(); if (t) t.akhiri(); }
  function berikutnya() { var ly = daftarSoal(); return ly[ly.indexOf(soal) + 1]; }

  /* ---------- Kartu soal ---------- */
  var kartu, atasT, teksT, pesanT, barisT, target = null, langkah = 0, baru = true, diklik = 0, awal = 0, sejak = 0, jam = null, tamat = false;
  function pesan(t, baik) { pesanT.hidden = !t; pesanT.className = 'lat-pesan' + (baik ? ' baik' : ''); pesanT.textContent = t || ''; }
  function lepas() { if (target) target.classList.remove('lat-target'); target = null; }
  function buatKartu() {
    gaya();
    kartu = el('div', 'bawah'); kartu.id = 'latKartu'; kartu.setAttribute('role', 'region'); kartu.setAttribute('aria-label', 'Soal latihan');
    atasT = el('p', 'lat-kecil'); teksT = el('p'); teksT.setAttribute('aria-live', 'polite'); pesanT = el('p', 'lat-pesan'); pesanT.setAttribute('role', 'alert'); pesanT.hidden = true; barisT = el('div', 'lat-baris');
    kartu.append(atasT, teksT, pesanT, barisT);
    document.body.classList.add('lat-ada');
  }
  function tempatkan() {
    var d = document.querySelectorAll('dialog[open]:not(.lat)'), rumah = d.length ? d[d.length - 1] : document.body;
    if (kartu.parentNode !== rumah) rumah.appendChild(kartu);
  }
  function tombolKartu(daftar) { barisT.textContent = ''; daftar.forEach(function (b) { barisT.appendChild(b); }); }
  function pasangPandu() {
    atasT.textContent = 'Langkah ' + (langkah + 1) + ' dari ' + soal.langkah.length + ' · ' + soal.judul;
    tebal(teksT, soal.langkah[langkah].t);
    tombolKartu([tombol('', 'Lihat soal', function () { pembuka(true); }), tombol('', 'Lewati langkah', maju), tombol('', 'Keluar', akhiri)]);
  }
  function maju() {
    lepas(); pesan('');
    if (langkah + 1 < soal.langkah.length) { langkah++; baru = true; diklik = 0; awal = catatan.length; sejak = Date.now(); return; }
    tamat = true; setTimeout(hasilPandu, 600);
  }
  function detak() {
    if (!soal || tamat || mandiri || (dlg && dlg.open)) { if (kartu && mandiri) tempatkan(); return; }
    tempatkan();
    var l = soal.langkah[langkah];
    if (l.sudah && l.sudah()) { maju(); return; }
    if (baru) { pasangPandu(); baru = false; }
    if (diklik) {
      if (!l.butuh || catatan.slice(awal).some(function (c) { return c.f === l.butuh; })) { maju(); return; }
      if (Date.now() - diklik > 2500) { diklik = 0; pesan('Belum tersimpan. Periksa isiannya, lalu tekan sekali lagi.'); }
      return;
    }
    var e = l.s();
    if (!terlihat(e)) {
      lepas();
      if (Date.now() - sejak > 1500) for (var i = langkah - 1; i >= 0; i--) if (soal.langkah[i].balik && !soal.langkah[i].sudah()) { langkah = i; baru = true; diklik = 0; sejak = Date.now(); return; }
      if (Date.now() - sejak > 5000) pesan('Tombolnya belum terlihat. Tunggu sebentar, atau tekan "Lewati langkah".');
      return;
    }
    sejak = Date.now();
    if (e !== target) {
      lepas(); target = e; e.classList.add('lat-target'); pesan('');
      e.scrollIntoView({ block: 'center', behavior: 'instant' });
      var r = e.getBoundingClientRect();
      kartu.className = (r.top + r.height / 2 > window.innerHeight / 2) ? 'atas' : 'bawah';
    } else if (!e.classList.contains('lat-target')) e.classList.add('lat-target');
    if (l.mau !== undefined && String(e.value).trim().toLowerCase() === String(l.mau).toLowerCase() && document.activeElement !== e) maju();
    else if (l.mau !== undefined && e.tagName === 'SELECT' && e.value === l.mau) maju();
  }
  ['click', 'mousedown'].forEach(function (jenis) {
    document.addEventListener(jenis, function (ev) {
      if (!soal) return;
      /* Selama latihan, tautan WhatsApp tidak dibuka (nomornya karangan). */
      var wa = ev.target.closest && ev.target.closest('a[href*="wa.me"]');
      if (wa && jenis === 'click') { ev.preventDefault(); catatan.push({ f: 'wa', a: { href: wa.href } }); }
      if (mandiri || tamat || (dlg && dlg.open) || !terlihat(target) || (kartu && kartu.contains(ev.target))) return;
      var l = soal.langkah[langkah];
      var label = target.closest('label'), kena = target.contains(ev.target) || (label && label.contains(ev.target));
      if (kena) { if (jenis === 'click' && l.mau === undefined && !l.sudah) { var yang = langkah; setTimeout(function () { if (langkah === yang && !tamat) diklik = Date.now(); }, 80); } return; }
      if (l.boleh && ev.target.closest && ev.target.closest(l.boleh)) return;   // isian milik langkah ini boleh disentuh
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (jenis === 'click') pesan('Bukan di situ. Tekan yang bergaris kuning.');
    }, true);
  });

  function pembuka(sedang) {
    var isi = layar(soal.judul, sedang ? 'Lanjutkan' : 'Keluar latihan', sedang ? null : akhiri);
    isi.appendChild(el('p', null, soal.cerita));
    if (sedang) return;
    isi.appendChild(el('p', null, 'Tombol yang harus ditekan diberi garis kuning. Data ini karangan; data asli tidak berubah.'));
    isi.appendChild(tombol('lat-utama', 'Mulai, tunjukkan caranya', function () { tutup(); lepas(); langkah = 0; baru = true; diklik = 0; awal = catatan.length; sejak = Date.now(); tamat = false; }));
    isi.appendChild(tombol('', 'Coba sendiri tanpa penunjuk', function () { mulai(soal, true); }));
  }
  function akhirSoal(isi) {
    var n = berikutnya();
    if (n) isi.appendChild(tombol('', 'Lanjut: ' + n.judul, function () { mulai(n); }));
    isi.appendChild(tombol('', 'Selesai latihan', akhiri));
  }
  function hasilPandu() {
    var kurang = soal.periksa(catatan, dunia);
    var isi = layar(kurang ? 'Belum selesai' : 'Benar ✓', 'Keluar latihan', akhiri);
    isi.appendChild(el('p', null, kurang || 'Sekarang coba sendiri tanpa penunjuk.'));
    isi.appendChild(tombol('lat-utama', kurang ? 'Ulangi panduannya' : 'Coba sendiri', function () { mulai(soal, !kurang); }));
    akhirSoal(isi);
  }
  function kartuMandiri() {
    atasT.textContent = 'Coba sendiri · ' + soal.judul;
    teksT.textContent = soal.cerita;
    tombolKartu([tombol('lat-utama', 'Periksa jawaban', periksa), tombol('', 'Bantu saya', function () { mulai(soal); }), tombol('', 'Keluar', akhiri)]);
    tempatkan();
  }
  function periksa() {
    var salah = soal.periksa(catatan, dunia);
    if (salah) { pesan('✗ ' + salah); return; }
    tandai(soal.id); pesan('✓ Benar! Anda sudah bisa.', true);
    var n = berikutnya();
    tombolKartu([tombol('lat-utama', n ? 'Praktik berikutnya' : 'Selesai latihan', function () { if (n) mulai(n); else akhiri(); }), tombol('', 'Ulang', function () { mulai(soal, true); }), tombol('', 'Keluar', akhiri)]);
  }

  /* Tombol "Panduan" di kepala halaman; soal yang sedang berjalan dilanjutkan setelah halaman siap. */
  function jaga() {
    if (!CFG || !document.body) return;
    var siap = CFG.siap();
    var k = document.querySelector(CFG.tempatTombol);
    if (siap && k && !k.querySelector('.lat-buka')) { gaya(); k.insertBefore(tombol('lat-buka', 'Panduan', beranda), k.firstChild); }
    if (!siap) return;
    if (soal && !jam) {
      buatKartu(); awal = catatan.length; sejak = Date.now();
      if (mandiri) { tamat = false; kartuMandiri(); } else { tamat = true; pembuka(false); }
      jam = setInterval(detak, 200);
    } else if (!soal && CFG.bukaSekali && CFG.bukaSekali() && !ambil(localStorage, KUNCI + ':kenal:' + CFG.kunci) && !document.querySelector('dialog[open]')) {
      simpan(localStorage, KUNCI + ':kenal:' + CFG.kunci, '1'); beranda();
    }
  }

  window.MTO_LATIHAN = {
    cari: cari, terlihat: terlihat,
    pasang: function (cfg) {
      CFG = cfg;
      var k = ambil(sessionStorage, KUNCI).split('|');
      if (k[0] === cfg.kunci && T() && T().latihan()) {
        soal = cfg.soal.filter(function (s) { return s.id === k[1]; })[0] || null;
        mandiri = k[2] === 'sendiri';
        if (soal) dunia = cfg.dunia(soal);
      } else if (k[0] === cfg.kunci) simpan(sessionStorage, KUNCI, null);   // latihan sudah diakhiri dari tempat lain
      setInterval(jaga, 500);
    }
  };
})();
