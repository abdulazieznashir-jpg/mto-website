/* Kartu "Modul Pengajar" di panel HRD dan menu bawah "Modul" di profil guru. Hanya tampil jika database mengizinkan akun ini membaca bucket "modul". */
(function () {
  function cek() {
    var sb = window.MTO_SB || window.MTO_SB_PROFIL, k = document.getElementById('modulKartu');
    if (!sb || !k) return;
    try { /* kartu hanya pelengkap: kegagalan di sini tidak boleh mengganggu halaman */
      sb.storage.from('modul').list('', { limit: 1 }).then(function (r) { k.hidden = !(r.data && r.data.length); document.body.classList.toggle('ada-modul', !k.hidden); }, function () {});
    } catch (e) { /* abaikan */ }
  }
  document.addEventListener('mto-sb', cek);
  document.addEventListener('mto-sb-profil', cek);
  cek();
})();
