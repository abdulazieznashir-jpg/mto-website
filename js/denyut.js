/* Denyut kehadiran staf (WFH): selama halaman terbuka dan ada internet, kirim sinyal tiap 60 detik.
 * Server menganggap staf OFFLINE bila tidak ada sinyal > 150 detik (halaman ditutup / internet putus),
 * walau tombol Selesai kerja belum ditekan. Akun Owner dan non-staf diabaikan server. */
(function () {
  'use strict';
  var sb = null, token = '', jalan = false, timer = null;
  function ambilSb() { return window.MTO_SB || (window.MTO_ADMIN && window.MTO_ADMIN.sb) || null; }
  function denyut() {
    if (!sb || navigator.onLine === false) return;
    Promise.resolve(sb.rpc('staf_denyut')).then(function (r) {
      if (r && r.data === false) { clearInterval(timer); timer = null; }   // bukan staf: berhenti
      return sb.auth.getSession();
    }).then(function (s) { token = (s && s.data && s.data.session && s.data.session.access_token) || token; }).catch(function () { /* diam: internet putus = offline */ });
  }
  function mulai() {
    if (jalan) return; jalan = true;
    denyut(); timer = setInterval(denyut, 60000);
    window.addEventListener('online', denyut);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) denyut(); });
    /* Halaman ditutup: langsung offline tanpa menunggu batas waktu (usaha terbaik; bila gagal, batas 150 detik tetap berlaku) */
    window.addEventListener('pagehide', function () {
      if (!token || !sb) return;
      try {
        fetch((sb.supabaseUrl || 'https://bvltmjurkgnzmwtgdaic.supabase.co') + '/rest/v1/rpc/staf_keluar', {
          method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json', apikey: sb.supabaseKey || '', Authorization: 'Bearer ' + token }, body: '{}'
        });
      } catch (e) { /* abaikan */ }
    });
  }
  var coba = 0, cek = setInterval(function () {
    sb = ambilSb();
    if (sb) { clearInterval(cek); sb.auth.getSession().then(function (s) { if (s && s.data && s.data.session) { token = s.data.session.access_token; mulai(); } }); }
    else if (++coba > 300) clearInterval(cek);
  }, 1000);
})();
