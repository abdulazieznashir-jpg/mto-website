/* Daftar dan masuk Mahkota Tahfizh Online dengan email dan password.
 *
 * SUPABASE_URL      : Project URL dari Supabase (Project Settings → API).
 * SUPABASE_ANON_KEY : Publishable key (aman dipakai di browser karena RLS aktif).
 *                     JANGAN pakai secret key di halaman ini.
 */
(function () {
  var SUPABASE_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var WA = '6285727533000';
  var PAKET_URL = 'index.html#daftar';
  var sb = null;
  var mode = 'daftar';   // 'daftar' | 'masuk'
  var emailCek = '';
  var googleAda = false;   // tombol Google tampil
  var pakaiEmail = false;  // formulir daftar dengan email sudah dibuka
  var namaGoogle = '';     // nama pemilik akun Google
  var lengkapi = null;     // akun Google baru yang masih perlu mengisi data diri
  if (window.MTO_GOOGLE) MTO_GOOGLE.ambilTitipan();   // mengembalikan kode rujukan (?ref=) ke alamat
  // true saat peserta membuka halaman dari link reset password di email
  var pemulihan = /type=recovery/.test(window.location.hash);

  var $ = function (id) { return document.getElementById(id); };
  function esc(v) { return String(v || '').replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  }); }
  function waLink(text) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(text); }

  function showView(id) {
    ['viewAuth', 'viewCek', 'viewLupa', 'viewBaru'].forEach(function (v) {
      $(v).classList.toggle('hidden', v !== id);
    });
    window.scrollTo(0, 0);
  }
  function note(el, msg, bad) {
    el.textContent = msg || '';
    el.classList.toggle('bad', !!bad);
  }
  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  function pageUrl() { return window.location.origin + window.location.pathname; }

  // Tujuan daftar: 'sendiri' atau 'anak' (orang tua mendaftarkan anaknya).
  function untukDipilih() {
    var el = document.querySelector('#formAuth input[name="untuk"]:checked');
    return el ? el.value : 'sendiri';
  }
  /* Nama dari Google adalah nama pemilik akun. Saat orang tua memilih "Anak saya", nama itu pindah ke kolom wali. */
  function tukarNamaGoogle() {
    if (!lengkapi || !namaGoogle) return;
    var f = $('formAuth'), anak = untukDipilih() === 'anak', dari = anak ? f.nama : f.wali_nama, ke = anak ? f.wali_nama : f.nama;
    if (dari.value === namaGoogle) { dari.value = ''; if (!ke.value) ke.value = namaGoogle; }
  }
  function setUntuk() {
    var anak = mode === 'daftar' && untukDipilih() === 'anak';
    $('fldWali').classList.toggle('hidden', !anak);
    $('fldHub').classList.toggle('hidden', !anak);
    if (mode !== 'daftar') return;
    $('lblNama').textContent = anak ? 'Nama lengkap anak' : 'Nama lengkap';
    $('lblTgl').textContent = anak ? 'Tanggal lahir anak' : 'Tanggal lahir';
    $('jkLabel').textContent = anak ? 'Jenis kelamin anak' : 'Jenis kelamin';
    $('lblEmail').textContent = anak ? 'Email orang tua atau wali' : 'Email';
    $('fldHint').textContent = anak
      ? 'Akun dibuat dengan email orang tua. Password dipegang orang tua.'
      : 'Gunakan password yang mudah Anda ingat dan jangan dibagikan.';
    $('lgSub').textContent = anak
      ? 'Orang tua membuat akun untuk mendaftarkan anak.'
      : (googleAda ? 'Buat akun dengan Google atau email.' : 'Buat akun dengan email dan password.');
    if (lengkapi) $('lgSub').textContent = 'Masuk sebagai ' + lengkapi.email + '. Lengkapi data ' + (anak ? 'anak' : 'diri') + ' dulu, cukup sekali.';
  }

  /* Tab Daftar diringkas menjadi dua tombol (Google, email). Formulir dibuka setelah "Daftar dengan email" ditekan.
     Tanpa tombol Google (belum aktif, atau browser Instagram/Facebook) formulir selalu tampil seperti biasa. */
  function ringkas() {
    var tutup = mode === 'daftar' && !pakaiEmail && !lengkapi && !!$('btnGoogle');
    $('formAuth').classList.toggle('hidden', tutup);
    if ($('btnDaftarEmail')) $('btnDaftarEmail').classList.toggle('hidden', !tutup);
  }
  function pasangTombolEmail() {
    if (!$('btnGoogle') || $('btnDaftarEmail')) return;
    var f = $('formAuth'), b = document.createElement('button');
    b.type = 'button'; b.id = 'btnDaftarEmail'; b.className = 'mg-tombol'; b.textContent = 'Daftar dengan email';
    b.addEventListener('click', function () { pakaiEmail = true; note($('notice'), ''); ringkas(); f.nama.focus(); });
    f.parentNode.insertBefore(b, f);
    /* Orang yang sudah mulai mengisi sebelum tombol muncul jangan diganggu */
    if (f.contains(document.activeElement) || f.nama.value || f.email.value || f.password.value) pakaiEmail = true;
  }

  function setMode(m) {
    mode = m;
    var daftar = m === 'daftar';
    $('tabDaftar').setAttribute('aria-selected', daftar);
    $('tabMasuk').setAttribute('aria-selected', !daftar);
    $('fldNama').classList.toggle('hidden', !daftar);
    $('fldHint').classList.toggle('hidden', !daftar);
    $('fldTgl').classList.toggle('hidden', !daftar);
    $('fldJk').classList.toggle('hidden', !daftar);
    $('fldUntuk').classList.toggle('hidden', !daftar);
    $('lupaWrap').classList.toggle('hidden', daftar);
    $('password').setAttribute('autocomplete', daftar ? 'new-password' : 'current-password');
    $('btnKirim').textContent = daftar ? 'Daftar' : 'Masuk';
    $('lgSub').textContent = daftar
      ? 'Buat akun dengan email dan password.'
      : (googleAda ? 'Masuk dengan Google atau email Anda.' : 'Masuk dengan email dan password Anda.');
    setUntuk();
    ringkas();
    if (!daftar) { $('lblEmail').textContent = 'Email'; }
    if (sb) note($('notice'), '');
  }

  function setBusy(btn, busy, label) {
    btn.disabled = busy;
    if (label) btn.textContent = label;
  }

  function msgErr(err) {
    var m = (err && err.message) || '';
    if (/invalid login credentials/i.test(m)) return 'Email atau password salah.';
    if (/email not confirmed/i.test(m)) return 'Email belum dikonfirmasi. Buka email Anda lalu klik link konfirmasi.';
    if (/rate|too many|seconds/i.test(m)) return 'Terlalu sering mencoba. Tunggu sebentar lalu coba lagi.';
    if (/at least|password/i.test(m)) return 'Password minimal 8 karakter.';
    if (/already registered|already been registered/i.test(m)) return 'Email ini sudah terdaftar. Pilih tab "Sudah punya akun".';
    return 'Belum berhasil. Coba lagi.';
  }

  /* ---------- Pendaftar dan sesi ---------- */
  // Dipanggil setiap kali ada sesi aktif (setelah masuk atau konfirmasi email).
  // Pendaftar baru dibuatkan baris peserta dengan status awal 'terdaftar'.
  function pastikanPeserta(user) {
    var alamat = (user.email || '').toLowerCase();
    /* Akun khusus Bimbel 100: tidak dibuatkan data peserta */
    if (window.MTO_SWITCH && window.MTO_SWITCH.khususBimbel(alamat)) { window.location.replace('bimbel100.html'); return; }
    var meta = user.user_metadata || {};
    var baris = { email: alamat, nama: meta.nama || '', status: 'terdaftar' };
    if (meta.tgl) { baris.tanggal_lahir = meta.tgl; baris.usia = window.MTO_TGL ? MTO_TGL.usia(meta.tgl) : null; }
    if (meta.jk) baris.jenis_kelamin = meta.jk;
    if (meta.untuk === 'anak' && meta.wali_nama) { baris.wali_nama = String(meta.wali_nama).slice(0, 120); if (meta.wali_hub) baris.wali_hubungan = meta.wali_hub; }
    var admin = ['abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'dzikrymaoelana@gmail.com', 'mahkota.to15@gmail.com', 'nurushofwilcans@gmail.com', 'nafaaliffauziah@gmail.com'].indexOf(alamat) !== -1;
    if (admin) { window.location.replace('admin.html'); return; }
    /* Akun tim (staf) tidak pernah dijadikan murid: cek dulu, baru buat data murid */
    var keProfil = function () {
      /* Akun Google baru: Google hanya memberi nama dan email, jadi tanggal lahir dan jenis kelamin ditanyakan sekali */
      if (!meta.tgl && window.MTO_GOOGLE && MTO_GOOGLE.pakaiGoogle(user)) {
        sb.from('peserta').select('email').eq('email', alamat).maybeSingle().then(function (r) {
          if (r.error || r.data) window.location.replace('profil.html'); else mintaLengkap(user);
        }, function () { window.location.replace('profil.html'); });
        return;
      }
      sb.from('peserta').upsert(baris, { onConflict: 'email', ignoreDuplicates: true })
        .then(function () { window.location.replace('profil.html'); }, function () { window.location.replace('profil.html'); });
    };
    sb.rpc('absen_status_saya').then(function (x) {
      var st = x && x.data && x.data.staf;
      /* Guru: langsung ke profil (tampilan guru), tidak dibuatkan data murid */
      if (!st) return sb.rpc('profil_pengajar_saya').then(function (g) {
        if (g && g.data && g.data.is_pengajar) window.location.replace('profil.html'); else keProfil();
      }, keProfil);
      window.location.replace((st.peran === 'hrd' || st.peran === 'qc' || st.peran === 'medsos') ? 'hrd.html' : (st.peran === 'dealmaker' ? 'admin.html' : 'admin.html#tugas'));
    }, keProfil);
  }

  /* ---------- Lengkapi data akun Google baru ---------- */
  function mintaLengkap(user) {
    if (lengkapi) return;
    lengkapi = user;
    $('formAuth').style.visibility = '';
    setMode('daftar');
    $('tabDaftar').parentNode.classList.add('hidden');
    $('lblEmail').closest('.fld').classList.add('hidden');
    $('password').closest('.fld').classList.add('hidden');
    $('fldHint').classList.add('hidden');
    if ($('kotakGoogle')) $('kotakGoogle').classList.add('hidden');
    document.querySelector('#viewAuth h1').textContent = 'Lengkapi data';
    var m = user.user_metadata || {}, f = $('formAuth');
    namaGoogle = m.nama || m.full_name || m.name || '';
    if (untukDipilih() === 'anak') { if (!f.wali_nama.value) f.wali_nama.value = namaGoogle; } else if (!f.nama.value) f.nama.value = namaGoogle;
    $('btnKirim').textContent = 'Simpan dan lanjut';
    var ganti = document.createElement('button');
    ganti.type = 'button'; ganti.className = 'link'; ganti.textContent = 'Pakai akun lain';
    ganti.addEventListener('click', function () { var u = function () { window.location.replace(pageUrl() + window.location.search); }; sb.auth.signOut().then(u, u); });
    f.parentNode.insertBefore(ganti, f.nextSibling);
    showView('viewAuth');
  }

  /* ---------- Lupa password ---------- */
  function kirimReset(e) {
    e.preventDefault();
    var alamat = (e.target.email.value || '').trim().toLowerCase();
    if (!validEmail(alamat)) { note($('noticeLupa'), 'Tulis email yang benar.', true); return; }
    if (!sb) { note($('noticeLupa'), 'Layanan masuk belum tersedia.', true); return; }
    var btn = $('btnKirimLupa');
    setBusy(btn, true, 'Mengirim…');
    sb.auth.resetPasswordForEmail(alamat, { redirectTo: pageUrl() }).then(function (r) {
      setBusy(btn, false, 'Kirim link reset');
      if (r.error) { note($('noticeLupa'), msgErr(r.error), true); return; }
      note($('noticeLupa'), 'Link untuk mengatur ulang password sudah dikirim. Cek email Anda, termasuk folder spam.');
    });
  }

  function simpanPasswordBaru(e) {
    e.preventDefault();
    var pass = e.target.password.value || '';
    if (pass.length < 8) { note($('noticeBaru'), 'Password minimal 8 karakter.', true); return; }
    var btn = $('btnSimpanBaru');
    setBusy(btn, true, 'Menyimpan…');
    sb.auth.updateUser({ password: pass }).then(function (r) {
      setBusy(btn, false, 'Simpan password baru');
      if (r.error) { note($('noticeBaru'), msgErr(r.error), true); return; }
      pemulihan = false;
      history.replaceState(null, '', pageUrl());
      e.target.reset();
      pastikanPeserta(r.data.user);
    });
  }

  /* ---------- Alur ---------- */
  function kirim(e) {
    e.preventDefault();
    var f = e.target;
    var alamat = (f.email.value || '').trim().toLowerCase();
    var pass = f.password.value || '';
    var n = (f.nama ? f.nama.value : '').trim();
    if (!lengkapi && !validEmail(alamat)) { note($('notice'), 'Tulis email yang benar.', true); return; }
    if (mode === 'daftar' && !n) { note($('notice'), untukDipilih() === 'anak' ? 'Tulis nama lengkap anak.' : 'Tulis nama lengkap Anda.', true); return; }
    if (!lengkapi && pass.length < 8) { note($('notice'), 'Password minimal 8 karakter.', true); return; }
    var tglIn = mode === 'daftar' ? ($('tglInput').value || '') : '';
    var usiaIn = tglIn ? MTO_TGL.usia(tglIn) : 0;
    var jkIn = mode === 'daftar' ? ((f.querySelector('input[name="jk"]:checked') || {}).value || '') : '';
    if (mode === 'daftar' && !tglIn) { note($('notice'), untukDipilih() === 'anak' ? 'Pilih tanggal lahir anak dengan lengkap dan benar.' : 'Pilih tanggal lahir Anda dengan lengkap dan benar.', true); return; }
    var untuk = mode === 'daftar' ? untukDipilih() : 'sendiri';
    var waliNama = (f.wali_nama ? f.wali_nama.value : '').trim();
    var hubIn = (f.querySelector('input[name="hub"]:checked') || {}).value || '';
    if (mode === 'daftar' && untuk === 'anak') {
      if (usiaIn < 4 || usiaIn > 17) { note($('notice'), 'Usia anak harus antara 4 dan 17 tahun. Untuk usia 18 tahun ke atas, pilih "Diri sendiri".', true); return; }
    } else if (mode === 'daftar') {
      if (usiaIn < 10) { note($('notice'), 'Anak di bawah 10 tahun didaftarkan oleh orang tua. Pilih "Anak saya" di atas.', true); return; }
      if (usiaIn > 100) { note($('notice'), 'Usia harus antara 10 dan 100 tahun.', true); return; }
    }
    if (mode === 'daftar' && !jkIn) { note($('notice'), untuk === 'anak' ? 'Pilih jenis kelamin anak.' : 'Pilih jenis kelamin Anda.', true); return; }
    if (mode === 'daftar' && untuk === 'anak' && !waliNama) { note($('notice'), 'Tulis nama orang tua atau wali.', true); return; }
    if (mode === 'daftar' && untuk === 'anak' && !hubIn) { note($('notice'), 'Pilih hubungan Anda dengan anak: Ayah, Ibu, atau Wali.', true); return; }
    if (!sb) { note($('notice'), 'Layanan masuk belum tersedia.', true); return; }

    var ref = (new URLSearchParams(window.location.search).get('ref') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    var btn = $('btnKirim');
    var label = mode === 'daftar' ? 'Daftar' : 'Masuk';
    setBusy(btn, true, 'Memproses…');
    note($('notice'), '');
    var dataAkun = Object.assign({ nama: n, tgl: tglIn, jk: jkIn }, untuk === 'anak' ? { untuk: 'anak', wali_nama: waliNama, wali_hub: hubIn } : {}, ref ? { ref: ref } : {});

    if (lengkapi) {
      sb.auth.updateUser({ data: dataAkun }).then(function (r) {
        if (r.error) throw r.error;
        pastikanPeserta(r.data.user);
      }).catch(function () {
        setBusy(btn, false, 'Simpan dan lanjut');
        note($('notice'), 'Data belum tersimpan. Periksa koneksi lalu coba lagi.', true);
      });
      return;
    }
    if (mode === 'daftar') {
      sb.auth.signUp({
        email: alamat,
        password: pass,
        options: { data: dataAkun, emailRedirectTo: pageUrl() }
      }).then(function (r) {
        setBusy(btn, false, label);
        if (r.error) { note($('notice'), msgErr(r.error), true); return; }
        // Email sudah terdaftar tetapi belum dikonfirmasi: Supabase tidak mengirim error, identities kosong.
        if (r.data.user && r.data.user.identities && r.data.user.identities.length === 0) {
          note($('notice'), msgErr({ message: 'already registered' }), true);
          return;
        }
        if (r.data.session) return; // Konfirmasi email nonaktif: onAuthStateChange langsung menangani.
        emailCek = alamat;
        $('cekEmail').textContent = alamat;
        showView('viewCek');
      });
    } else {
      sb.auth.signInWithPassword({ email: alamat, password: pass }).then(function (r) {
        setBusy(btn, false, label);
        if (r.error) { note($('notice'), msgErr(r.error), true); return; }
        // Sukses: onAuthStateChange menangani.
      });
    }
  }

  /* ---------- Inisialisasi ---------- */
  function mulai() {
    var tglEl = $('tglInput'), sekarangISO = new Date().toISOString().slice(0, 10);
    tglEl.max = sekarangISO;
    tglEl.min = (new Date().getFullYear() - 100) + '-01-01';
    $('tabDaftar').addEventListener('click', function () { setMode('daftar'); });
    $('tabMasuk').addEventListener('click', function () { setMode('masuk'); });
    $('formAuth').addEventListener('submit', kirim);
    Array.prototype.forEach.call(document.querySelectorAll('#formAuth input[name="untuk"]'), function (r) { r.addEventListener('change', function () { tukarNamaGoogle(); setUntuk(); note($('notice'), ''); }); });
    $('btnMasukSekarang').addEventListener('click', function () {
      setMode('masuk');
      showView('viewAuth');
      $('formAuth').email.value = emailCek;
    });
    $('btnLupa').addEventListener('click', function () { note($('noticeLupa'), ''); showView('viewLupa'); });
    $('btnBatalLupa').addEventListener('click', function () { setMode('masuk'); showView('viewAuth'); });
    $('formLupa').addEventListener('submit', kirimReset);
    $('formBaru').addEventListener('submit', simpanPasswordBaru);
    setMode('daftar');
    if (window.MTO_GOOGLE) {
      /* Formulir ditahan sebentar (paling lama 0,8 detik) sampai diketahui Google aktif atau tidak, supaya tampilan tidak melompat */
      var tampilkan = function () { $('formAuth').style.visibility = ''; };
      $('formAuth').style.visibility = 'hidden'; setTimeout(tampilkan, 800);
      if (MTO_GOOGLE.galat()) note($('notice'), MTO_GOOGLE.galat(), true);
      MTO_GOOGLE.pasang({
        url: SUPABASE_URL, kunci: SUPABASE_ANON_KEY, klien: function () { return sb; },
        sebelum: function () { return { ref: (new URLSearchParams(window.location.search).get('ref') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) }; },
        pesan: function (t, b) { note($('notice'), t, b); },
        siap: function () {
          googleAda = true;
          pasangTombolEmail(); ringkas();
          if (lengkapi) { $('kotakGoogle').classList.add('hidden'); return; }
          if (mode === 'daftar') setUntuk(); else $('lgSub').textContent = 'Masuk dengan Google atau email Anda.';
        },
        selesai: tampilkan
      });
    }

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      note($('notice'), 'Layanan masuk belum tersedia.', true);
      $('btnKirim').disabled = true;
      return;
    }

    var s = document.createElement('script');
    s.src = SUPABASE_JS;
    s.onload = function () {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      // Dipanggil saat halaman dibuka (INITIAL_SESSION) dan setiap ada masuk baru,
      // termasuk ketika peserta mengklik link konfirmasi di email.
      if (pemulihan) showView('viewBaru');
      sb.auth.onAuthStateChange(function (event, session) {
        if (event === 'PASSWORD_RECOVERY') { pemulihan = true; showView('viewBaru'); return; }
        if (pemulihan) return; // selama membuat password baru, jangan tampilkan status dulu
        if (session && session.user && (event === 'INITIAL_SESSION' || event === 'SIGNED_IN')) {
          pastikanPeserta(session.user);
        }
      });
    };
    s.onerror = function () { note($('notice'), 'Tidak dapat memuat layanan masuk. Periksa koneksi Anda.', true); };
    document.head.appendChild(s);
  }

  mulai();
})();
