/* Ketuk logo/judul pojok kiri atas = muat ulang (berlaku di browser biasa maupun mode aplikasi). Tampilannya tidak berubah. */
(function () {
  'use strict';
  if (window.__mtoKetukLogo) return;
  window.__mtoKetukLogo = true;
  /* profil.html hanya untuk mode guru; bagi peserta, logo tetap menuju beranda */
  var SASARAN = '.adm-topbar-brand,.adm-side-brand,.hp-kiri,.kg-logo,.tm-atas a:not(.kembali),body.mode-guru .pf-brand';
  var diketik = [];
  var css = document.createElement('style');
  css.textContent = SASARAN + '{cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}';
  document.head.appendChild(css);
  /* Catat isian yang benar-benar diubah pengguna (bukan kotak cari), termasuk pilihan dropdown dan coretan tanda tangan */
  function catat(e) {
    var t = e.target;
    if (!e.isTrusted || !t.matches || !t.matches('textarea,select,canvas,[contenteditable="true"],input:not([type=search]):not([type=checkbox]):not([type=radio])')) return;
    if (e.type === 'pointerdown' && t.tagName !== 'CANVAS') return;
    if (/cari|periode|urut|filter|bulan/i.test(t.id + ' ' + (t.placeholder || ''))) return;
    if (diketik.indexOf(t) < 0) diketik.push(t);
  }
  ['input', 'change', 'pointerdown'].forEach(function (n) { document.addEventListener(n, catat, true); });
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest(SASARAN)) return;
    e.preventDefault();
    var belum = diketik.some(function (t) { return t.isConnected && (t.tagName === 'CANVAS' || (t.value !== undefined ? t.value : t.textContent) !== ''); });
    if (belum && !window.confirm('Ada isian yang belum disimpan. Tetap muat ulang?')) return;
    document.body.style.transition = 'opacity .2s';
    document.body.style.opacity = '.55';
    window.location.reload();
  }, true);
  /* Kembali dari cache browser: pastikan halaman tidak tertinggal pudar */
  window.addEventListener('pageshow', function () { if (document.body) document.body.style.opacity = ''; });
})();

/* Segarkan halaman dengan TARIK KE BAWAH (pull-to-refresh) untuk aplikasi di layar utama (mode standalone).
 * Di mode itu browser tidak punya tombol refresh dan gestur tarik bawaan Safari tidak ada.
 * Hanya aktif di mode aplikasi; di browser biasa dibiarkan (browser punya gestur sendiri).
 * Tarik hanya dihitung bila halaman sudah di paling atas, tidak di dalam kotak yang bisa digulir,
 * dan tidak sedang mengetik. Ambang 70 px; lepas sebelum itu = batal. */
(function () {
  'use strict';
  var app = false;
  try { app = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches); } catch (e) { /* abaikan */ }
  if (!app || document.getElementById('mtoTarik')) return;

  var AMBANG = 70, MAKS = 120;
  var css = document.createElement('style');
  css.textContent =
    '#mtoTarik{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 8px);z-index:2147483000;height:40px;padding:0 16px 0 12px;border-radius:999px;' +
    'background:rgba(255,255,255,.97);color:#1D1D1F;border:1px solid rgba(0,0,0,.08);box-shadow:0 4px 16px rgba(0,0,0,.2);' +
    'display:flex;align-items:center;gap:8px;white-space:nowrap;font:600 14px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;' +
    'opacity:0;pointer-events:none;transform:translate(-50%,-70px)}' +
    '#mtoTarik svg{flex:0 0 auto}' +
    '#mtoTarik.siap{color:#8A6A12}' +
    '#mtoTarik.muter svg{animation:mtoMuter .8s linear infinite}' +
    '#mtoTarik.kembali{transition:transform .25s ease,opacity .25s ease}' +
    'body.mtoMuat{transition:opacity .35s ease;opacity:.55}' +
    '@keyframes mtoMuter{to{transform:rotate(360deg)}}' +
    '@media print{#mtoTarik{display:none}}';
  document.head.appendChild(css);

  var ind = document.createElement('div');
  ind.id = 'mtoTarik'; ind.setAttribute('aria-hidden', 'true');
  ind.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg><span></span>';
  document.documentElement.appendChild(ind);   /* di luar <body> supaya tidak ikut memudar */
  var ikon = ind.firstChild, label = ind.lastChild;
  label.textContent = 'Tarik untuk menyegarkan';

  var y0 = 0, x0 = 0, tarik = false, jarak = 0, sibuk = false, aktif = false;

  function bisaGulir(el) {
    /* true bila tarikan sebaiknya DIABAIKAN karena menyentuh: kotak yang sudah digulir ke bawah, kotak yang bisa digeser mendatar,
     * atau lapisan melayang (pop-up/sheet/menu bawah = elemen position:fixed). Di situ tarik bawah harus bekerja untuk elemen itu. */
    for (var n = el; n && n !== document.documentElement; n = n.parentElement) {
      if (n === document.body) continue;
      var cs = getComputedStyle(n);
      if (cs.position === 'fixed') return true;
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && n.scrollHeight > n.clientHeight && n.scrollTop > 0) return true;
      if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && n.scrollWidth > n.clientWidth) return true;
    }
    return false;
  }
  function diAtas() { return (window.pageYOffset || document.documentElement.scrollTop || 0) <= 0; }
  function sedangMengetik(el) { return !!(el && el.closest && el.closest('input,textarea,select,[contenteditable="true"]')); }
  function adaDialog() { return !!document.querySelector('dialog[open],[role="dialog"]:not([hidden]),[aria-modal="true"]:not([hidden])'); }
  function formTerisi() {
    /* Jangan muat ulang bila ada isian yang sedang diketik/diubah (mencegah data form hilang karena salah tarik) */
    var a = document.activeElement;
    if (a && a !== document.body && a.matches && a.matches('input,textarea,select,[contenteditable="true"]')) return true;
    var els = document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),textarea');
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.type === 'checkbox' || e.type === 'radio') { if (e.checked !== e.defaultChecked) return true; }
      else if (e.value !== e.defaultValue) return true;
    }
    return false;
  }

  function gambar(d) {
    var t = Math.min(d, MAKS), siap = d >= AMBANG;
    ind.style.opacity = String(Math.min(1, t / 40));
    ind.style.transform = 'translate(-50%,' + (t - 70 + 10) + 'px)';
    ikon.style.transform = 'rotate(' + Math.round(t * 3) + 'deg)';
    ind.classList.toggle('siap', siap);
    label.textContent = siap ? 'Lepas untuk menyegarkan' : 'Tarik untuk menyegarkan';
  }
  function tutup() {
    ind.classList.add('kembali');
    ind.style.opacity = '0'; ind.style.transform = 'translate(-50%,-70px)';
    setTimeout(function () { ind.classList.remove('kembali'); ikon.style.transform = ''; label.textContent = 'Tarik untuk menyegarkan'; }, 260);
  }

  document.addEventListener('touchstart', function (e) {
    tarik = false; aktif = false; jarak = 0;
    if (sibuk || e.touches.length !== 1) return;
    var t = e.target;
    if (!diAtas() || bisaGulir(t) || sedangMengetik(t) || adaDialog() || formTerisi()) return;
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; aktif = true;
  }, { passive: true });

  document.addEventListener('touchmove', function (e) {
    if (!aktif || sibuk) return;
    if (e.touches.length !== 1) { aktif = false; if (tarik) { tarik = false; tutup(); } return; }
    var dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
    if (!tarik) {
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy)) { if (dy < -4 || Math.abs(dx) > 12) aktif = false; return; }
      if (!diAtas()) { aktif = false; return; }
      if (dy < 10) return;
      tarik = true;
    }
    if (!diAtas() || dy <= 0) { tarik = false; aktif = false; tutup(); return; }
    jarak = dy * 0.5;                       /* tarikan terasa berat, seperti aplikasi biasa */
    if (e.cancelable) e.preventDefault();   /* cegah halaman ikut memantul */
    gambar(jarak);
  }, { passive: false });

  function selesai() {
    if (!aktif && !tarik) return;
    var cukup = tarik && jarak >= AMBANG;
    aktif = false; tarik = false;
    if (cukup) {
      sibuk = true;
      ind.classList.add('kembali', 'muter'); ind.classList.remove('siap');
      ikon.style.transform = ''; label.textContent = 'Menyegarkan\u2026';
      ind.style.opacity = '1'; ind.style.transform = 'translate(-50%,' + (AMBANG - 60) + 'px)';
      if (document.body) document.body.classList.add('mtoMuat');
      setTimeout(function () { window.location.reload(); }, 900);   /* cukup lama agar terlihat */
    } else if (jarak > 0) { tutup(); }
    jarak = 0;
  }
  /* Halaman dipulihkan dari cache (tombol kembali / aplikasi dibuka lagi): pastikan indikator tidak tertinggal dan tarik aktif lagi */
  window.addEventListener('pageshow', function (e) { if (e.persisted) { sibuk = false; ind.classList.remove('muter', 'kembali'); ind.style.opacity = '0'; ind.style.transform = 'translate(-50%,-70px)'; label.textContent = 'Tarik untuk menyegarkan'; if (document.body) document.body.classList.remove('mtoMuat'); } });
  document.addEventListener('touchend', selesai, { passive: true });
  document.addEventListener('touchcancel', function () { if (tarik) { tarik = false; aktif = false; jarak = 0; tutup(); } }, { passive: true });

  /* Penangkal gangguan iPhone (WebKit, mode aplikasi): setelah keyboard ditutup, layar kadang tetap dihitung setinggi saat keyboard
   * terbuka, sehingga menu bawah dan tombol trial (position:fixed) "melayang" di tengah layar.
   * 1) Cegah: lepaskan kolom isian sebelum formulir dikirim / dialog ditutup, supaya keyboard menutup lebih dulu.
   * 2) Paksa browser menghitung ulang tata letak.
   * 3) Bila dua kali gagal: geser menu ke posisi sehat terakhir (dicatat selama halaman terbuka) sampai browser pulih sendiri. */
  var ISIAN = 'input,textarea,select,[contenteditable="true"]';
  var tundaBetul = null, sehat = 0, geser = 0, gagal = 0;
  function menuBawah() {
    var n = document.querySelector('.adm-bottomnav, .bottom-nav, nav[class*="bottomnav"]');
    if (!n) return null;
    var cs = getComputedStyle(n);
    return (cs.display === 'none' || cs.position !== 'fixed') ? null : n;
  }
  function mengetik() { var a = document.activeElement; return !!(a && a.matches && a.matches(ISIAN)); }
  function lepasIsian() { if (mengetik()) document.activeElement.blur(); }
  function setGeser(n, px) {
    if (px === geser) return;
    geser = px;
    n.style.transform = px ? 'translate3d(0,' + px + 'px,0)' : '';
    document.documentElement.style.setProperty('--mto-geser', px + 'px');   /* tombol trial ikut turun */
  }
  /* 0 = sehat; selain itu jarak menu dari tempat seharusnya. null = belum bisa dinilai. */
  function simpang(n) {
    var vv = window.visualViewport;
    if (mengetik() || (vv && vv.scale > 1.02)) return null;
    var bawah = Math.round(n.getBoundingClientRect().bottom - geser);
    if (bawah <= 0) return null;
    var tegak = Math.min(screen.width, screen.height) < 500 && window.innerHeight > window.innerWidth;
    if (tegak) {
      if (bawah > sehat && bawah <= screen.height + 2) sehat = bawah;
      if (sehat - bawah > 60) return sehat - bawah;
      if (screen.height - bawah > 110) return screen.height - bawah;
    }
    var dasar = vv ? vv.offsetTop + vv.height : window.innerHeight;
    return Math.abs(bawah - dasar) > 3 ? bawah - dasar : 0;
  }
  function hitungUlang(n) {
    n.style.display = 'none'; void n.offsetHeight; n.style.display = '';
    var h = document.documentElement, t = h.style.height;
    h.style.height = 'calc(100% + 1px)'; void h.offsetHeight; h.style.height = t;
    window.scrollTo(window.pageXOffset, window.pageYOffset);
  }
  function betulkan() {
    var n = menuBawah(); if (!n) return;
    if (geser) {   /* sudah digeser: hanya bandingkan dengan posisi sehat, jangan berkedip */
      if (mengetik()) return;
      var kurang = sehat - Math.round(n.getBoundingClientRect().bottom - geser);
      if (kurang <= 60) { gagal = 0; setGeser(n, 0); } else setGeser(n, kurang);
      return;
    }
    var s = simpang(n);
    if (s === null) return;
    if (!s) { gagal = 0; return; }
    if (gagal < 2) {
      hitungUlang(n);
      setTimeout(function () {
        var m = menuBawah(), x = m && simpang(m);
        if (!x) return;
        if (++gagal >= 2 && x > 60 && !geser && Math.round(m.getBoundingClientRect().bottom) + x === sehat) setGeser(m, x);
        else if (gagal < 2) betulkan();
      }, 350);
    }
  }
  function jadwalBetul() { clearTimeout(tundaBetul); tundaBetul = setTimeout(betulkan, 250); }
  function mulaiLagi() { gagal = 0; jadwalBetul(); }
  document.addEventListener('submit', lepasIsian, true);
  document.addEventListener('close', function () { lepasIsian(); mulaiLagi(); }, true);
  document.addEventListener('focusout', function () { setTimeout(mulaiLagi, 100); });
  ['scroll', 'resize', 'focus', 'touchend'].forEach(function (e) { window.addEventListener(e, jadwalBetul, { passive: true }); });
  ['orientationchange', 'pageshow'].forEach(function (e) { window.addEventListener(e, mulaiLagi); });
  document.addEventListener('visibilitychange', mulaiLagi);
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', mulaiLagi); window.visualViewport.addEventListener('scroll', jadwalBetul); }
  setInterval(betulkan, 3000);
  jadwalBetul();
})();
