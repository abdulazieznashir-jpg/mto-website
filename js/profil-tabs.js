/* Navigasi akun: bar bawah (Pencapaian, Notifikasi, Saya) dan halaman Pengaturan.
 * Pengaturan memuat Data diri, Ubah password, lalu Afiliasi, Bantuan, dan Keluar.
 * Setiap layar punya hash sendiri di URL dan tidak memuat ulang halaman.
 */
(function () {
  var LAYAR = {
    pencapaian: 'pencapaian',
    notifikasi: 'notifikasi',
    saya: 'saya',
    peringkat: 'peringkat',
    pengaturan: 'pengaturan',
    afiliasi: 'afiliasi',
    bantuan: 'bantuan'
  };
  // Afiliasi dan Bantuan berada di bawah Saya; Pengaturan punya pintasan sendiri di bar bawah.
  var TAB_INDUK = { afiliasi: 'saya', bantuan: 'saya' };
  var panes = document.querySelectorAll('.pf-pane');
  var tabs = document.querySelectorAll('.pf-tab[data-tab]');

  function tampilkan(nama) {
    if (!LAYAR[nama]) nama = 'pencapaian';
    /* Mode lihat guru hanya punya Saya, Peringkat, dan Notifikasi. Layar lain disembunyikan CSS, jadi tanpa ini halaman bisa kosong. */
    if (document.body.classList.contains('lihat-guru') && nama !== 'notifikasi' && nama !== 'peringkat') nama = 'saya';
    var tab = TAB_INDUK[nama] || nama;
    panes.forEach(function (p) {
      p.classList.toggle('is-on', p.getAttribute('data-pane') === nama);
    });
    tabs.forEach(function (t) {
      t.setAttribute('aria-selected', t.getAttribute('data-tab') === tab ? 'true' : 'false');
    });
    if (location.hash !== '#' + nama) {
      history.replaceState(null, '', '#' + nama);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (nama === 'notifikasi') {
      window.dispatchEvent(new CustomEvent('notifikasi:buka'));
    }
  }

  function dariHash() {
    tampilkan(location.hash.replace('#', '') || 'pencapaian');
  }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      tampilkan(t.getAttribute('data-tab'));
    });
  });

  // Tombol apa pun dengan data-go (roda gigi, kembali, Afiliasi, Bantuan).
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-go]');
    if (!a) return;
    e.preventDefault();
    tampilkan(a.getAttribute('data-go'));
  });

  window.MTO_TAMPILKAN_TAB = tampilkan;
  window.addEventListener('hashchange', dariHash);
  dariHash();
})();
