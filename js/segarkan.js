/* Tombol "Segarkan" untuk aplikasi di layar utama (mode standalone).
 * Di mode itu browser tidak punya tombol refresh, jadi pengguna harus menutup lalu membuka aplikasi.
 * Tombol hanya muncul di mode aplikasi; di browser biasa tidak ditampilkan. */
(function () {
  'use strict';
  var app = false;
  try { app = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches); } catch (e) { /* abaikan */ }
  if (!app || document.getElementById('mtoSegarkan')) return;

  var css = document.createElement('style');
  css.textContent =
    '#mtoSegarkan{position:fixed;left:14px;bottom:max(14px,env(safe-area-inset-bottom));z-index:2147483000;width:44px;height:44px;border-radius:50%;' +
    'border:1px solid rgba(0,0,0,.08);background:rgba(255,255,255,.92);color:#1D1D1F;box-shadow:0 2px 10px rgba(0,0,0,.18);' +
    '-webkit-backdrop-filter:saturate(180%) blur(12px);backdrop-filter:saturate(180%) blur(12px);display:flex;align-items:center;justify-content:center;' +
    'padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent;opacity:.88}' +
    '#mtoSegarkan:active{transform:scale(.94)}' +
    '#mtoSegarkan.muter svg{animation:mtoMuter .8s linear infinite}' +
    '@keyframes mtoMuter{to{transform:rotate(360deg)}}' +
    '@media print{#mtoSegarkan{display:none}}@media (min-width:1024px){#mtoSegarkan{display:none}}';
  document.head.appendChild(css);

  var b = document.createElement('button');
  b.type = 'button'; b.id = 'mtoSegarkan'; b.title = 'Segarkan halaman'; b.setAttribute('aria-label', 'Segarkan halaman');
  b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';
  b.addEventListener('click', function () { b.classList.add('muter'); setTimeout(function () { window.location.reload(); }, 120); });
  document.body.appendChild(b);

  /* Jika ada bar menu di bawah layar (HP), tombol duduk tepat di atasnya supaya tidak menutupi menu */
  function atur() {
    var n = document.querySelector('.adm-bottomnav, .bottom-nav, nav[class*="bottomnav"]'), t = 0;
    if (n) { var r = n.getBoundingClientRect(), cs = getComputedStyle(n); if (cs.display !== 'none' && cs.position === 'fixed' && r.height > 0) t = Math.max(0, window.innerHeight - r.top); }
    b.style.bottom = t ? (t + 12) + 'px' : '';
  }
  /* Penangkal gangguan iPhone: kadang menu bawah (position:fixed) "melayang" di tengah layar karena tinggi layar salah hitung.
   * Bila bagian bawah menu tidak sama dengan dasar layar yang terlihat, paksa browser menghitung ulang letaknya. */
  var tundaBetul = null;
  function betulkan() {
    var n = document.querySelector('.adm-bottomnav, .bottom-nav, nav[class*="bottomnav"]');
    if (!n) return;
    var cs = getComputedStyle(n);
    if (cs.display === 'none' || cs.position !== 'fixed') return;
    var vv = window.visualViewport, dasar = vv ? vv.offsetTop + vv.height : window.innerHeight;
    if (Math.abs(n.getBoundingClientRect().bottom - dasar) <= 3) return;
    n.style.display = 'none'; void n.offsetHeight; n.style.display = '';
    atur();
  }
  function jadwalBetul() { clearTimeout(tundaBetul); tundaBetul = setTimeout(betulkan, 250); }
  ['scroll', 'resize', 'orientationchange', 'pageshow', 'focus', 'visibilitychange'].forEach(function (e) { window.addEventListener(e, jadwalBetul, { passive: true }); });
  document.addEventListener('visibilitychange', jadwalBetul);
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', jadwalBetul); window.visualViewport.addEventListener('scroll', jadwalBetul); }
  setInterval(betulkan, 4000);
  atur(); window.addEventListener('resize', atur); window.addEventListener('orientationchange', atur);
  setTimeout(atur, 600); setTimeout(atur, 2500);
})();
