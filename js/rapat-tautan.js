/* Tombol ke halaman Rapat: hanya tampil bagi Pembina dan HRD pengisi (diperiksa database). */
(function () {
  function pasang() {
    var sb = window.MTO_SB; if (!sb) return;
    sb.rpc('rapat_akses').then(function (r) {
      if (!r || r.error || !r.data || document.getElementById('keRapat')) return;
      var k = document.getElementById('konten'), a = document.createElement('a');
      a.id = 'keRapat'; a.href = 'rapat.html'; a.textContent = 'Rapat dan keluhan pengajar ›';
      a.style.cssText = 'display:block;margin:0 0 12px;padding:14px;border-radius:14px;background:#fff;color:inherit;font-weight:600;text-decoration:none';
      k.insertBefore(a, k.firstChild);
    });
  }
  if (window.MTO_SB) pasang(); else document.addEventListener('mto-sb', pasang);
})();
