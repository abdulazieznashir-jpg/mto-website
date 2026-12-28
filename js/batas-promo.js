/* Batas promo pendaftaran untuk halaman pendukung (deals, paket-belajar).
 * Tanggal ini HARUS sama dengan PROMO_HABIS di index.html, bimbingan-hafalan-30-juz.html, dan chatadmin.html,
 * testimoni.html, serta dengan aturan harga di database (daftar_pendaftaran). Kalau promo diperpanjang, ubah semuanya bersamaan.
 *
 * Pemakaian di HTML:
 *   data-normal="Rp350.000"  -> teks diganti dengan nilai ini setelah promo berakhir
 *   data-promo="aktif"       -> hanya tampil selama promo berjalan
 *   data-promo="habis"       -> hanya tampil setelah promo berakhir (tulis juga atribut hidden)
 */
(function () {
  'use strict';
  var AKHIR = Date.parse('2027-01-01T00:00:00+07:00');
  function terapkan() {
    document.querySelectorAll('[data-normal]').forEach(function (e) { e.textContent = e.getAttribute('data-normal'); });
    document.querySelectorAll('[data-promo]').forEach(function (e) { e.hidden = e.getAttribute('data-promo') !== 'habis'; });
  }
  var sisa = AKHIR - Date.now();
  if (sisa <= 0) terapkan();
  /* Halaman yang masih terbuka saat promo berakhir ikut berubah (batas setTimeout browser sekitar 24 hari). */
  else if (sisa < 20 * 864e5) setTimeout(terapkan, sisa + 500);
})();
