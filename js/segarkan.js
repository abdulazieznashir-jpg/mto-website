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
    '#mtoTarik{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 8px);z-index:2147483000;width:40px;height:40px;margin-left:-20px;border-radius:50%;' +
    'background:rgba(255,255,255,.96);color:#1D1D1F;border:1px solid rgba(0,0,0,.08);box-shadow:0 2px 10px rgba(0,0,0,.18);' +
    'display:flex;align-items:center;justify-content:center;opacity:0;pointer-events:none;transform:translateY(-70px)}' +
    '#mtoTarik.siap{color:#8A6A12}' +
    '#mtoTarik.muter svg{animation:mtoMuter .8s linear infinite}' +
    '#mtoTarik.kembali{transition:transform .2s ease,opacity .2s ease}' +
    '@keyframes mtoMuter{to{transform:rotate(360deg)}}' +
    '@media print{#mtoTarik{display:none}}';
  document.head.appendChild(css);

  var ind = document.createElement('div');
  ind.id = 'mtoTarik'; ind.setAttribute('aria-hidden', 'true');
  ind.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';
  document.body.appendChild(ind);
  var ikon = ind.firstChild;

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
    var t = Math.min(d, MAKS);
    ind.style.opacity = String(Math.min(1, t / 40));
    ind.style.transform = 'translateY(' + (t - 70 + 10) + 'px)';
    ikon.style.transform = 'rotate(' + Math.round(t * 3) + 'deg)';
    ind.classList.toggle('siap', d >= AMBANG);
  }
  function tutup() {
    ind.classList.add('kembali');
    ind.style.opacity = '0'; ind.style.transform = 'translateY(-70px)';
    setTimeout(function () { ind.classList.remove('kembali'); ikon.style.transform = ''; }, 220);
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
      ind.classList.add('kembali', 'muter');
      ind.style.opacity = '1'; ind.style.transform = 'translateY(' + (AMBANG - 60) + 'px)';
      setTimeout(function () { window.location.reload(); }, 250);
    } else if (jarak > 0) { tutup(); }
    jarak = 0;
  }
  /* Halaman dipulihkan dari cache (tombol kembali / aplikasi dibuka lagi): pastikan indikator tidak tertinggal dan tarik aktif lagi */
  window.addEventListener('pageshow', function (e) { if (e.persisted) { sibuk = false; ind.classList.remove('muter', 'kembali'); ind.style.opacity = '0'; ind.style.transform = 'translateY(-70px)'; } });
  document.addEventListener('touchend', selesai, { passive: true });
  document.addEventListener('touchcancel', function () { if (tarik) { tarik = false; aktif = false; jarak = 0; tutup(); } }, { passive: true });

  /* Penangkal gangguan iPhone: kadang menu bawah (position:fixed) "melayang" di tengah layar karena tinggi layar salah hitung.
   * Dua pembanding: (1) dasar layar yang dilaporkan browser, (2) tinggi layar fisik (screen.height) - cadangan untuk kasus ketika
   * angka dari (1) ikut salah. Hanya iPhone (layar sempit), tidak saat mengetik/zoom. Bila menyimpang, paksa hitung ulang letaknya. */
  var tundaBetul = null;
  function menuBawah() {
    var n = document.querySelector('.adm-bottomnav, .bottom-nav, nav[class*="bottomnav"]');
    if (!n) return null;
    var cs = getComputedStyle(n);
    return (cs.display === 'none' || cs.position !== 'fixed') ? null : n;
  }
  function melayang(n) {
    var vv = window.visualViewport, bawah = n.getBoundingClientRect().bottom;
    if (bawah <= 0) return false;
    if (vv && vv.scale > 1.02) return false;                                  /* sedang di-zoom */
    var a = document.activeElement;
    if (a && a.matches && a.matches('input,textarea,select,[contenteditable="true"]')) return false;   /* keyboard terbuka */
    var dasar = vv ? vv.offsetTop + vv.height : window.innerHeight;
    if (Math.abs(bawah - dasar) > 3) return true;
    var sempit = Math.min(screen.width, screen.height) < 500;                 /* iPhone */
    if (sempit && window.innerHeight > window.innerWidth && screen.height - bawah > 110) return true;
    return false;
  }
  function betulkan() {
    var n = menuBawah();
    if (!n || !melayang(n)) return;
    n.style.display = 'none'; void n.offsetHeight; n.style.display = '';
    var h = document.documentElement, t = h.style.height;
    h.style.height = 'calc(100% + 1px)'; void h.offsetHeight; h.style.height = t;
    window.scrollTo(window.pageXOffset, window.pageYOffset);
    setTimeout(function () { var m = menuBawah(); if (m && melayang(m)) { m.style.display = 'none'; void m.offsetHeight; m.style.display = ''; } }, 350);
  }
  function jadwalBetul() { clearTimeout(tundaBetul); tundaBetul = setTimeout(betulkan, 250); }
  ['scroll', 'resize', 'orientationchange', 'pageshow', 'focus', 'visibilitychange', 'touchend'].forEach(function (e) { window.addEventListener(e, jadwalBetul, { passive: true }); });
  document.addEventListener('visibilitychange', jadwalBetul);
  document.addEventListener('touchend', jadwalBetul, { passive: true });
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', jadwalBetul); window.visualViewport.addEventListener('scroll', jadwalBetul); }
  setInterval(betulkan, 3000);
  jadwalBetul();
})();
