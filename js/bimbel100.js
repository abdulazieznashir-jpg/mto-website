/* Halaman Bimbel 100 (materi lalu kuis untuk anak).
 * Pintu masuk: wajib login, hanya akun yang diizinkan (MTO_SWITCH.bolehBimbel), lalu pasang Switch Account dan mulai js/bimbel100-kuis.js. */
(function () {
  var SUPABASE_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';

  var s = document.createElement('script');
  s.src = SUPABASE_JS;
  s.onload = function () {
    var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    sb.auth.getSession().then(function (r) {
      var sesi = r && r.data && r.data.session;
      if (!sesi) { window.location.replace('login'); return; }
      var user = sesi.user || {};
      if (!window.MTO_SWITCH || !window.MTO_SWITCH.bolehBimbel(user.email)) { window.location.replace('profil.html'); return; }
      var nama = ((user.user_metadata && user.user_metadata.nama) || '').trim().split(/\s+/)[0];
      /* Isi halaman baru dibuka setelah login dan izin akun lolos */
      document.getElementById('konten').hidden = false;
      if (window.MTO_BIMBEL) window.MTO_BIMBEL.init(nama, sb);
      window.MTO_SWITCH.pasang(sb, { host: document.getElementById('bbSwitch') });
      /* Akun khusus Bimbel 100 tidak punya halaman akun: tautan ke profil diganti tombol keluar */
      var ke = document.getElementById('bbKeAkun');
      if (ke && window.MTO_SWITCH.khususBimbel(user.email)) {
        var logo = document.querySelector('a.bb-brand');   /* logo tidak lagi menuju halaman akun: kuis yang sedang jalan tidak hilang */
        if (logo) { logo.removeAttribute('href'); logo.removeAttribute('aria-label'); }
        var k = document.createElement('button'); k.type = 'button'; k.className = 'bb-tombol bb-tombol-abu'; k.textContent = 'Keluar dari akun';
        k.addEventListener('click', function () { if (window.confirm('Keluar dari akun?')) sb.auth.signOut(); });
        ke.textContent = ''; ke.appendChild(k);
      }
    }, function () { window.location.replace('login'); });
    sb.auth.onAuthStateChange(function (e) { if (e === 'SIGNED_OUT') window.location.replace('login'); });
  };
  s.onerror = function () {
    /* Tanpa pustaka login, halaman tidak boleh tampil seolah terbuka */
    var m = document.getElementById('konten'); if (!m) return;
    m.hidden = false; m.textContent = ''; var p = document.createElement('p'); p.className = 'bb-sapa'; p.textContent = 'Tidak dapat memuat halaman. Periksa koneksi Anda, lalu muat ulang.'; m.appendChild(p);
  };
  document.head.appendChild(s);
})();
