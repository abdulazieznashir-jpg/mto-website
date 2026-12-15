/* Halaman profil peserta Mahkota Tahfizh Online.
 * Hanya bisa dibuka setelah masuk. Tanpa sesi aktif, pengunjung dikembalikan ke login.html.
 */
(function () {
  var SUPABASE_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var sb = null;
  var user = null;

  var $ = function (id) { return document.getElementById(id); };

  function note(msg, bad) {
    var el = $('notice');
    el.textContent = msg || '';
    el.classList.toggle('bad', !!bad);
  }

  function msgErr(err) {
    var m = (err && err.message) || '';
    if (/at least|password/i.test(m)) return 'Password minimal 8 karakter.';
    if (/same password|different from the old/i.test(m)) return 'Password baru harus berbeda dari password lama.';
    if (/rate|too many|seconds/i.test(m)) return 'Terlalu sering mencoba. Tunggu sebentar lalu coba lagi.';
    return 'Belum berhasil. Coba lagi.';
  }

  function namaUser() {
    return (user && user.user_metadata && user.user_metadata.nama) || '';
  }

  function inisial(nama, email) {
    var kata = (nama || '').trim().split(/\s+/).filter(Boolean);
    if (kata.length) {
      var a = kata[0].charAt(0);
      var b = kata.length > 1 ? kata[kata.length - 1].charAt(0) : '';
      return (a + b).toUpperCase();
    }
    return (email || '?').charAt(0).toUpperCase();
  }

  function fmtTanggal(iso) {
    if (!iso) return '–';
    try {
      return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) { return '–'; }
  }

  function render() {
    var nama = namaUser();
    $('pfNama').textContent = nama || 'Peserta';
    $('pfAvatar').textContent = inisial(nama, user.email);
    $('pfEmail').textContent = user.email;
    $('vNama').textContent = nama || '–';
    $('vEmail').textContent = user.email;
    $('vTgl').textContent = fmtTanggal(user.created_at);
    $('formNama').nama.value = nama;
    if (window.MTO_MAHKOTA) window.MTO_MAHKOTA.pasangAvatar(user);
  }

  function bukaForm(form, tombolUbah, buka) {
    form.classList.toggle('hidden', !buka);
    if (tombolUbah) tombolUbah.setAttribute('aria-expanded', buka ? 'true' : 'false');
  }

  /* ---------- Nama ---------- */
  function toggleNama() {
    var buka = $('formNama').classList.contains('hidden');
    bukaForm($('formNama'), null, buka);
    if (buka) $('formNama').nama.focus();
  }

  function simpanNama(e) {
    e.preventDefault();
    var n = ($('formNama').nama.value || '').trim();
    if (!n) { note('Tulis nama lengkap Anda.', true); return; }
    var btn = $('btnSimpanNama');
    btn.disabled = true;
    sb.auth.updateUser({ data: { nama: n } }).then(function (r) {
      btn.disabled = false;
      if (r.error) { note('Nama belum tersimpan. Coba lagi.', true); return; }
      user = r.data.user;
      render();
      bukaForm($('formNama'), null, false);
      note('Nama sudah disimpan.');
    });
  }

  /* ---------- Kontak pendaftaran (WA dan kota) ---------- */
  var daftarSaya = null;

  function muatKontak() {
    sb.rpc('pendaftaran_saya_lengkap').then(function (r) {
      if (r.error || !r.data) { $('kontakDaftar').hidden = true; return; }
      daftarSaya = r.data;
      $('kontakDaftar').hidden = false;
      $('vWa').textContent = daftarSaya.wa || '–';
      $('vKota').textContent = daftarSaya.kota || '–';
      $('formWa').wa.value = daftarSaya.wa || '';
      $('formKota').kota.value = daftarSaya.kota || '';
    });
  }

  function toggleKontak(form, tombol, fokus) {
    var buka = form.classList.contains('hidden');
    bukaForm(form, tombol, buka);
    if (buka) form[fokus].focus();
  }

  function simpanKontak(e) {
    e.preventDefault();
    var form = e.target;
    var wa = (form.wa ? form.wa.value : daftarSaya.wa) || '';
    var kota = (form.kota ? form.kota.value : daftarSaya.kota) || '';
    var isWa = form.id === 'formWa';
    var btn = isWa ? $('btnSimpanWa') : $('btnSimpanKota');
    if (isWa && !wa.replace(/\D/g, '')) { note('Tulis nomor WhatsApp Anda.', true); return; }
    if (!isWa && !kota.trim()) { note('Tulis nama kota Anda.', true); return; }
    btn.disabled = true;
    sb.rpc('ubah_kontak_pendaftaran', { p_wa: isWa ? wa : (daftarSaya.wa || ''), p_kota: isWa ? (daftarSaya.kota || '') : kota }).then(function (r) {
      btn.disabled = false;
      if (r.error) { note((r.error.message && r.error.message.indexOf('tidak valid') !== -1) || (r.error.message && r.error.message.indexOf('wajib') !== -1) ? r.error.message : 'Belum tersimpan. Coba lagi.', true); return; }
      daftarSaya.wa = r.data.wa;
      daftarSaya.kota = r.data.kota;
      $('vWa').textContent = daftarSaya.wa;
      $('vKota').textContent = daftarSaya.kota;
      $('formWa').wa.value = daftarSaya.wa;
      $('formKota').kota.value = daftarSaya.kota;
      bukaForm(form, null, false);
      note('Kontak sudah disimpan.');
    });
  }

  /* ---------- Password ---------- */
  function togglePass() {
    var buka = $('formPass').classList.contains('hidden');
    bukaForm($('formPass'), $('btnEditPass'), buka);
    if (buka) $('formPass').password.focus();
  }

  function simpanPass(e) {
    e.preventDefault();
    var pass = $('formPass').password.value || '';
    if (pass.length < 8) { note('Password minimal 8 karakter.', true); return; }
    var btn = $('btnSimpanPass');
    btn.disabled = true;
    sb.auth.updateUser({ password: pass }).then(function (r) {
      btn.disabled = false;
      if (r.error) { note(msgErr(r.error), true); return; }
      $('formPass').reset();
      bukaForm($('formPass'), $('btnEditPass'), false);
      note('Password sudah diubah.');
    });
  }

  /* ---------- Keluar ---------- */
  function keluar() {
    if (!sb) { window.location.replace('login'); return; }
    sb.auth.signOut().then(function () {
      window.location.replace('login');
    });
  }

  /* ---------- Inisialisasi ---------- */
  function mulai() {
    $('btnEditNama').addEventListener('click', toggleNama);
    $('btnBatalNama').addEventListener('click', function () { bukaForm($('formNama'), null, false); render(); });
    $('formNama').addEventListener('submit', simpanNama);

    $('btnEditWa').addEventListener('click', function () { toggleKontak($('formWa'), null, 'wa'); });
    $('btnBatalWa').addEventListener('click', function () { bukaForm($('formWa'), null, false); $('formWa').wa.value = daftarSaya ? daftarSaya.wa || '' : ''; });
    $('formWa').addEventListener('submit', simpanKontak);
    $('btnEditKota').addEventListener('click', function () { toggleKontak($('formKota'), null, 'kota'); });
    $('btnBatalKota').addEventListener('click', function () { bukaForm($('formKota'), null, false); $('formKota').kota.value = daftarSaya ? daftarSaya.kota || '' : ''; });
    $('formKota').addEventListener('submit', simpanKontak);

    $('btnEditPass').addEventListener('click', togglePass);
    $('btnBatalPass').addEventListener('click', function () { $('formPass').reset(); bukaForm($('formPass'), $('btnEditPass'), false); });
    $('formPass').addEventListener('submit', simpanPass);

    $('btnKeluar').addEventListener('click', keluar);

    var s = document.createElement('script');
    s.src = SUPABASE_JS;
    s.onload = function () {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      sb.auth.getSession().then(function (r) {
        if (!r.data || !r.data.session) { window.location.replace('login'); return; }
        user = r.data.session.user;
        var adminEmail = ['abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'dzikrymaoelana@gmail.com', 'mahkota.to15@gmail.com', 'nurushofwilcans@gmail.com', 'nafaaliffauziah@gmail.com'];
        var pantulTerakhir = 0;
        try { pantulTerakhir = Number(sessionStorage.getItem('mto_pantul') || 0); } catch (e) { /* abaikan */ }
        var adalahAdmin = adminEmail.indexOf((user.email || '').toLowerCase()) !== -1;
        var kotakAdmin = document.getElementById('adminBaruBox');
        if (adalahAdmin && kotakAdmin) kotakAdmin.hidden = false;
        var pilihSwitch = document.getElementById('profilSwitch');
        var bungkusSwitch = document.getElementById('profilSwitchWrap');
        if (adalahAdmin && bungkusSwitch) bungkusSwitch.hidden = false;
        if (adalahAdmin && pilihSwitch) {
          var simpanTampilan = '';
          try { simpanTampilan = sessionStorage.getItem('mto_tampilan') || ''; } catch (e) { /* abaikan */ }
          var simpanPic = '';
          try { simpanPic = sessionStorage.getItem('mto_pic') || ''; } catch (e) { /* abaikan */ }
          var simpanGuru = '';
          try { simpanGuru = sessionStorage.getItem('mto_guru') || ''; } catch (e) { /* abaikan */ }
          pilihSwitch.value = simpanTampilan === 'dealmaker' && simpanPic ? 'dealmaker|' + simpanPic
            : simpanTampilan === 'guru' && simpanGuru ? 'guru|' + simpanGuru
            : (['owner', 'aftersales'].indexOf(simpanTampilan) !== -1 ? simpanTampilan : 'peserta');
          pilihSwitch.addEventListener('change', function () {
            var nilai = pilihSwitch.value.split('|'), t = nilai[0], pic = nilai[1] || '';
            try {
              sessionStorage.setItem('mto_tampilan', t);
              if (t === 'guru') { sessionStorage.setItem('mto_guru', pic); sessionStorage.removeItem('mto_pic'); }
              else { sessionStorage.removeItem('mto_guru'); if (pic) sessionStorage.setItem('mto_pic', pic); else sessionStorage.removeItem('mto_pic'); }
            } catch (e) { /* abaikan */ }
            if (t === 'guru') { window.location.reload(); return; }
            if (t === 'peserta') { if (document.body.classList.contains('lihat-guru')) window.location.reload(); return; }
            window.location.href = 'admin';
          });
        }
        /* Owner yang memilih "Peserta" di Switch Account tetap di halaman profil untuk testing */
        var mauPeserta = false;
        try { mauPeserta = ['peserta', 'guru'].indexOf(sessionStorage.getItem('mto_tampilan')) !== -1; } catch (e) { /* abaikan */ }
        if (adalahAdmin && !mauPeserta && Date.now() - pantulTerakhir > 15000) { window.location.replace('admin'); return; }
        render();
        if (window.MTO_PUSH) window.MTO_PUSH.bangun(sb, '#puProfil', '.none', '/profil');
        muatKontak();
        if (window.MTO_MAHKOTA) window.MTO_MAHKOTA.init(sb, user);
        if (window.MTO_AFILIASI) window.MTO_AFILIASI.init(sb, user);
      });
      sb.auth.onAuthStateChange(function (event) {
        if (event === 'SIGNED_OUT') window.location.replace('login');
      });
    };
    s.onerror = function () { note('Tidak dapat memuat halaman. Periksa koneksi Anda.', true); };
    document.head.appendChild(s);
  }

  mulai();
})();
