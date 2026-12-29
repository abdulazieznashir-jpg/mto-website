/* Kartu "Modul Pengajar" di panel HRD dan profil guru. Hanya tampil jika database mengizinkan akun ini membaca bucket "modul". */
(function () {
  function cek() {
    var sb = window.MTO_SB || window.MTO_SB_PROFIL, k = document.getElementById('modulKartu');
    if (!sb || !k) return;
    sb.storage.from('modul').list('', { limit: 1 }).then(function (r) { k.hidden = !(r.data && r.data.length); });
  }
  document.addEventListener('mto-sb', cek);
  document.addEventListener('mto-sb-profil', cek);
  cek();
})();
