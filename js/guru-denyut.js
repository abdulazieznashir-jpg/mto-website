/* Denyut online pengajar: hanya selama layar aplikasi terbuka. Server menolak akun yang bukan pengajar aktif. */
(function () {
  'use strict';
  var sb = null, token = '', timer = null, pengajar = null;
  function catatan() {
    if (document.getElementById('olCatatan')) return;
    var m = document.querySelector('main'); if (!m) return;
    var p = document.createElement('p'); p.id = 'olCatatan';
    p.style.cssText = 'text-align:center;font-size:12.5px;color:#6E6E73;margin:16px';
    p.textContent = 'Selama aplikasi ini terbuka, admin MTO dapat melihat bahwa Anda sedang online.';
    m.appendChild(p);
  }
  function denyut() {
    if (!sb || pengajar === false || document.hidden || navigator.onLine === false) return;
    sb.auth.getSession().then(function (s) {
      token = (s && s.data && s.data.session && s.data.session.access_token) || '';
      if (!token) return;
      return sb.rpc('guru_denyut').then(function (r) {
        if (r.error) return;
        pengajar = r.data === true;
        if (pengajar) catatan(); else clearInterval(timer);
      });
    }).catch(function () { /* internet putus = offline */ });
  }
  function keluar() {
    if (!sb || !token || !pengajar) return;
    try {
      fetch((sb.supabaseUrl || 'https://bvltmjurkgnzmwtgdaic.supabase.co') + '/rest/v1/rpc/guru_keluar', {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', apikey: sb.supabaseKey || '', Authorization: 'Bearer ' + token }, body: '{}'
      }).catch(function () {});
    } catch (e) { /* batas 150 detik tetap berlaku */ }
  }
  function mulai() {
    if (sb || !window.MTO_SB_PROFIL) return;
    sb = window.MTO_SB_PROFIL;
    denyut(); timer = setInterval(denyut, 60000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) keluar(); else denyut(); });
    window.addEventListener('pagehide', keluar);
  }
  document.addEventListener('mto-sb-profil', mulai);
  mulai();
})();
