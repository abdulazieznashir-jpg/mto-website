/* Modul pengajar. Isi modul TIDAK ada di repo: disimpan di Supabase Storage (bucket privat "modul"),
 * dan hanya bisa diunduh akun yang diizinkan oleh policy di database. */
(function () {
  var SUPABASE_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var isi = document.getElementById('isi');
  /* modul.html?bab=3 membuka bab3.html; nama yang tidak ada di pemilih bab kembali ke bab 1 */
  var cocok = /[?&]bab=([0-9a-z]+)(&|$)/.exec(location.search);
  var BAB = cocok && document.querySelector('[data-bab="' + cocok[1] + '"]') ? cocok[1] : '1';
  var tautanBab = document.querySelector('[data-bab="' + BAB + '"]');
  tautanBab.setAttribute('aria-current', 'page');
  tautanBab.parentNode.scrollLeft = tautanBab.offsetLeft - tautanBab.parentNode.offsetLeft - 20;
  function tambahLanjut() {
    var n = tautanBab.nextElementSibling; if (!n) return;
    var a = document.createElement('a');
    a.href = n.getAttribute('href'); a.className = 'lanjut'; a.textContent = 'Lanjut ke ' + n.textContent + ' ›';
    isi.appendChild(a);
  }
  /* Ingat asal dari panel HRD, karena pindah bab mengubah referrer */
  var dariHrd = /\/hrd(\.html)?($|\?)/.test(document.referrer);
  try {
    if (!/\/modul(\.html)?($|\?)/.test(document.referrer)) sessionStorage.setItem('mto_modul_hrd', dariHrd ? '1' : '');
    else dariHrd = sessionStorage.getItem('mto_modul_hrd') === '1';
  } catch (e) { /* abaikan */ }
  if (dariHrd) document.getElementById('kembali').href = 'hrd.html';
  function pesan(teks, masuk) {
    var p = document.createElement('p');
    p.className = 'pesan'; p.textContent = teks + ' ';
    if (masuk) { var a = document.createElement('a'); a.href = 'login.html'; a.textContent = 'Masuk'; p.appendChild(a); }
    isi.textContent = ''; isi.appendChild(p);
  }
  var s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  s.onerror = function () { pesan('Tidak dapat memuat layanan. Periksa koneksi lalu muat ulang.'); };
  s.onload = function () {
    var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    sb.auth.getSession().then(function (r) {
      if (!r.data || !r.data.session) { pesan('Anda belum masuk.', true); return; }
      return sb.storage.from('modul').download('bab' + BAB + '.html').then(function (x) {
        if (x.error) { pesan('Modul tidak tersedia untuk akun ini.'); return; }
        return x.data.text().then(function (html) { isi.innerHTML = html; tambahLanjut(); });
      });
    }).catch(function () { pesan('Gagal memuat modul. Coba muat ulang halaman.'); });
  };
  document.head.appendChild(s);
})();
