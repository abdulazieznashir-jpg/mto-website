/* Daftar / masuk akun TIM (HRD, Deal Maker) dan GURU. Bukan untuk murid.
 * Guru: memilih namanya dari daftar pengajar; akun disambungkan ke data pengajar itu (RPC tim_gabung_guru).
 * Link berisi kode rahasia dari Owner: login-hrd?kode=XXXX. Akun yang daftar lewat link ini
 * otomatis menjadi staf dengan peran tersebut (RPC tim_gabung). Halaman ini tidak pernah membuat data murid. */
(function () {
  var SUPABASE_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var PERAN = document.body.getAttribute('data-peran');
  var NAMA_PERAN = document.body.getAttribute('data-nama-peran');
  var GURU = PERAN === 'guru';
  var SEBUTAN = GURU ? 'guru' : 'tim ' + NAMA_PERAN;
  var kunciDipilih = '';
  var kode = (new URLSearchParams(window.location.search).get('kode') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  var kodeOk = false;
  /* Undangan pribadi dari Owner: login-hrd?u=TOKEN (sekali pakai, untuk 1 orang) */
  var undang = (new URLSearchParams(window.location.search).get('u') || '').replace(/[^a-f0-9]/gi, '').toLowerCase();
  var undangOk = false, undangNama = '', undangAlasan = '';
  var mode = 'daftar';
  var sb = null;
  var sedangProses = false;
  var aksiSaya = false; /* true setelah orang menekan Daftar/Masuk di halaman ini */
  /* Datang dari link konfirmasi email: sesi baru, boleh langsung digabungkan */
  var dariEmail = /access_token=|[?&]code=|type=signup/.test(window.location.href);

  var $ = function (id) { return document.getElementById(id); };
  function show(id) {
    ['viewAuth', 'viewCek', 'viewInfo'].forEach(function (v) { $(v).classList.toggle('hidden', v !== id); });
    window.scrollTo(0, 0);
  }
  function note(msg, bad) { var el = $('notice'); el.textContent = msg || ''; el.classList.toggle('bad', !!bad); }
  function info(judul, teks, bisaKeluar, bisaGabung) {
    $('infoJudul').textContent = judul; $('infoTeks').textContent = teks;
    $('btnKeluar').classList.toggle('hidden', !bisaKeluar);
    $('btnGabung').classList.toggle('hidden', !bisaGabung);
    show('viewInfo');
  }
  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  function pesanError(e) {
    var m = (e && e.message) || '';
    if (/already registered|already been registered/i.test(m)) return 'Email ini sudah punya akun. Pilih "Sudah punya akun" lalu masuk.';
    if (/rate limit|only request this after/i.test(m)) return 'Pengiriman email konfirmasi sedang penuh. Tunggu sekitar 1 jam lalu coba daftar lagi dengan data yang sama, atau hubungi admin.';
    if (/invalid login credentials/i.test(m)) return 'Email atau password salah.';
    if (/email not confirmed/i.test(m)) return 'Email belum dikonfirmasi. Buka link konfirmasi di email Anda dulu.';
    if (/password/i.test(m) && /6|8|short|weak/i.test(m)) return 'Password minimal 8 karakter.';
    return m || 'Terjadi kesalahan. Coba lagi.';
  }
  function setMode(m) {
    mode = m;
    $('tabDaftar').setAttribute('aria-selected', String(m === 'daftar'));
    $('tabMasuk').setAttribute('aria-selected', String(m === 'masuk'));
    $('fldNama').classList.toggle('hidden', m !== 'daftar' || undangOk);
    var wa = document.querySelector('input[name="wa"]');
    if (wa) wa.closest('.fld').classList.toggle('hidden', m !== 'daftar');
    $('btnKirim').textContent = m === 'daftar' ? 'Daftar' : 'Masuk';
    var hg = $('fldHintGuru'); if (hg) hg.classList.toggle('hidden', m !== 'daftar' || undangOk);
    $('lupaLink').classList.toggle('hidden', m !== 'masuk');
    document.querySelector('input[name="password"]').setAttribute('autocomplete', m === 'daftar' ? 'new-password' : 'current-password');
    note('');
  }

  /* Setelah ada sesi: gabungkan ke tim (bila link berkode) lalu arahkan ke halaman kerjanya. */
  function setelahMasuk(user) {
    if (sedangProses) return;
    sedangProses = true;
    var meta = (user && user.user_metadata) || {};
    var lanjut = undangOk
      ? sb.rpc('tim_undang_pakai', { p_token: undang, p_wa: meta.wa || null }).then(function (r) {
          if (r.error) throw r.error;
          return r.data && r.data.tujuan;
        })
      : GURU
      ? (kodeOk
          ? sb.rpc('tim_gabung_guru', { p_kode: kode, p_kunci: kunciDipilih || meta.guru_kunci || '' }).then(function (r) {
              if (r.error) throw r.error;
              return r.data && r.data.tujuan;
            })
          : guruKlaim(meta))
      : kodeOk
      ? sb.rpc('tim_gabung', { p_peran: PERAN, p_kode: kode, p_nama: meta.nama || '', p_wa: meta.wa || null }).then(function (r) {
          if (r.error) throw r.error;
          return r.data && r.data.tujuan;
        })
      : sb.rpc('absen_status_saya').then(function (r) {
          var st = r && r.data && r.data.staf;
          if (st && st.peran === PERAN) return PERAN === 'dealmaker' ? 'admin.html' : 'hrd.html';
          if (st) return st.peran === 'hrd' || st.peran === 'qc' ? 'hrd.html' : 'admin.html';
          throw new Error('Akun ini belum terdaftar sebagai ' + SEBUTAN + '. Minta link pendaftaran ke admin, lalu buka link itu.');
        });
    lanjut.then(function (tujuan) {
      window.location.replace(tujuan || 'admin.html');
    }, function (e) {
      sedangProses = false;
      if (e && e.menunggu) {
        info('Menunggu persetujuan admin', 'Akun Anda sudah dibuat dan diajukan sebagai guru ' + e.nama + '. Admin akan memeriksa lalu menyambungkan akun ini ke data murid dan jadwal Anda. Setelah disetujui, masuk lagi di halaman ini.', true);
        return;
      }
      info('Belum bisa masuk', pesanError(e), true);
    });
  }

  /* Guru daftar sendiri (tanpa link undangan): ajukan nama yang dipilih, tunggu persetujuan admin. */
  function guruKlaim(meta) {
    return sb.rpc('profil_pengajar_saya').then(function (r) {
      if (r && r.data && r.data.is_pengajar) return { status: 'tersambung', tujuan: 'profil.html' };
      var kunci = kunciDipilih || meta.guru_kunci || '';
      return sb.rpc(kunci ? 'guru_klaim_ajukan' : 'guru_klaim_saya', kunci ? { p_kunci: kunci } : {}).then(function (x) {
        if (x.error) throw x.error;
        return x.data || {};
      });
    }).then(function (d) {
      if (d.status === 'tersambung') return d.tujuan || 'profil.html';
      if (d.status === 'menunggu') { var e = new Error('menunggu'); e.menunggu = true; e.nama = d.nama || ''; throw e; }
      if (d.status === 'ditolak') throw new Error('Pengajuan akun guru Anda tidak disetujui admin. Hubungi admin Mahkota Tahfizh Online.');
      throw new Error('Akun ini belum terdaftar sebagai guru. Pilih tab "Daftar", pilih nama Anda, lalu daftar dengan email lain, atau hubungi admin.');
    });
  }

  function kirim(ev) {
    ev.preventDefault();
    var f = ev.target;
    var email = (f.email.value || '').trim().toLowerCase();
    var pass = f.password.value || '';
    var nama = (f.nama.value || '').trim();
    if (undangOk) nama = undangNama;
    else if (GURU && f.kunci) {
      kunciDipilih = f.kunci.value || '';
      nama = kunciDipilih ? f.kunci.options[f.kunci.selectedIndex].text : '';
      if (mode === 'daftar' && !kunciDipilih) { note('Pilih nama Anda di daftar guru.', true); return; }
    }
    var wa = f.wa ? (f.wa.value || '').trim() : '';
    if (mode === 'daftar') {
      if (!kodeOk && !undangOk && !GURU) { note('Link pendaftaran tidak berlaku. Minta link terbaru ke admin.', true); return; }
      if (nama.length < 2) { note('Tulis nama lengkap Anda.', true); return; }
      if (f.wa && wa.replace(/\D/g, '').length < 9) { note('Tulis nomor WhatsApp yang aktif.', true); return; }
    }
    if (!validEmail(email)) { note('Tulis email yang benar.', true); return; }
    if (pass.length < 8) { note('Password minimal 8 karakter.', true); return; }
    aksiSaya = true;
    var btn = $('btnKirim'); btn.disabled = true; btn.textContent = 'Memproses…'; note('');
    var selesai = function () { btn.disabled = false; btn.textContent = mode === 'daftar' ? 'Daftar' : 'Masuk'; };
    if (mode === 'daftar' && GURU && !kodeOk && !undangOk) {
      /* Guru daftar mandiri: akun dibuat langsung terkonfirmasi di server, jadi tidak bergantung pada email konfirmasi. Bila gagal karena jaringan atau server, jatuh ke cara lama. */
      fetch(SUPABASE_URL + '/functions/v1/guru-daftar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY },
        body: JSON.stringify({ email: email, password: pass, kunci: kunciDipilih, website: (f.website && f.website.value) || '' })
      }).then(function (res) { return res.json().then(function (j) { return { s: res.status, j: j || {} }; }); })
        .then(function (r) {
          if (r.s === 200 && r.j.ok) {
            return sb.auth.signInWithPassword({ email: email, password: pass }).then(function (x) { selesai(); if (x.error) note(pesanError(x.error), true); });
          }
          selesai();
          if (r.s === 409 || r.s === 400) { note(r.j.error || 'Pendaftaran belum bisa diproses.', true); return; }
          daftarEmail();
        }, function () { daftarEmail(); });
      return;
    }
    daftarEmail();
    return;
    function daftarEmail() {
    if (mode === 'daftar') {
      sb.auth.signUp({
        email: email, password: pass,
        options: { data: GURU ? { nama: nama, guru_kunci: kunciDipilih, tim_peran: 'guru' } : { nama: nama, wa: wa, tim_peran: PERAN }, emailRedirectTo: window.location.origin + window.location.pathname + (undangOk ? '?u=' + undang : kodeOk ? '?kode=' + kode : '') }
      }).then(function (r) {
        selesai();
        if (r.error) { note(pesanError(r.error), true); return; }
        if (r.data.user && r.data.user.identities && r.data.user.identities.length === 0) { note(pesanError({ message: 'already registered' }), true); return; }
        if (r.data.session) return; /* konfirmasi email nonaktif: onAuthStateChange menangani */
        $('cekEmail').textContent = email;
        show('viewCek');
      });
    } else {
      sb.auth.signInWithPassword({ email: email, password: pass }).then(function (r) {
        selesai();
        if (r.error) note(pesanError(r.error), true);
      });
    }
    }
  }

  function muatNamaGuru() {
    var sel = document.querySelector('select[name="kunci"]'); if (!sel) return;
    (kodeOk ? sb.rpc('tim_guru_nama', { p_kode: kode }) : sb.rpc('guru_nama_daftar')).then(function (r) {
      var list = (!r.error && r.data) || [];
      sel.innerHTML = '';
      var o = document.createElement('option'); o.value = ''; o.textContent = list.length ? 'Pilih nama Anda' : 'Semua pengajar sudah memiliki akun'; sel.appendChild(o);
      list.forEach(function (x) { var op = document.createElement('option'); op.value = x.kunci; op.textContent = x.nama; sel.appendChild(op); });
    });
  }
  function mulai() {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    $('tabDaftar').addEventListener('click', function () { setMode('daftar'); });
    $('tabMasuk').addEventListener('click', function () { setMode('masuk'); });
    $('formAuth').addEventListener('submit', kirim);
    $('btnKeluar').addEventListener('click', function () {
      sb.auth.signOut().then(function () { window.location.reload(); }, function () { window.location.reload(); });
    });
    var cek = undang
      ? sb.rpc('tim_undang_cek', { p_token: undang }).then(function (r) {
          var x = (!r.error && r.data) || {};
          if (x.valid && x.peran !== PERAN) { window.location.replace('login-' + x.peran + '?u=' + undang); return new Promise(function () {}); }
          undangOk = !!x.valid; undangNama = x.nama || '';
          if (!undangOk) undangAlasan = x.alasan || 'tidak_ada';
          return undangOk;
        }, function () { return false; })
      : kode ? sb.rpc('tim_cek_kode', { p_peran: PERAN, p_kode: kode }).then(function (r) { return !r.error && r.data === true; }, function () { return false; }) : Promise.resolve(false);
    cek.then(function (ok) {
      kodeOk = ok && !undangOk;
      if (undangOk) {
        $('lgSub').textContent = 'Undangan untuk ' + undangNama + '. Buat akun dengan email dan password Anda sendiri. Link ini hanya bisa dipakai sekali.';
      }
      if (!ok && GURU) {
        /* Guru tanpa link undangan: boleh daftar sendiri, disambungkan setelah admin menyetujui. */
        setMode('daftar');
        muatNamaGuru();
        $('lgSub').textContent = (undang && undangAlasan !== 'dipakai' ? 'Link undangan ini sudah tidak berlaku, tapi Anda tetap bisa daftar di bawah. ' : '') +
          'Portal pengajar Mahkota Tahfizh Online. Pilih nama Anda untuk mengajukan akun; akses diaktifkan setelah disetujui admin.';
        var hg = $('fldHintGuru');
        if (hg) hg.textContent = 'Pilih nama sesuai data pengajar. Setelah disetujui admin, murid dan jadwal Anda otomatis tersambung ke akun ini. Nama belum tersedia? Silakan hubungi admin.';
      } else if (!ok) {
        /* Tanpa link berkode: hanya bisa masuk (untuk tim yang sudah terdaftar). */
        $('tabWrap').classList.add('hidden');
        setMode('masuk');
        $('lgSub').textContent = undang
          ? (undangAlasan === 'dipakai' ? 'Undangan ini sudah dipakai untuk membuat akun. Silakan masuk di bawah.' : 'Link undangan ini sudah tidak berlaku. Minta link baru ke admin. Tim yang sudah terdaftar tetap bisa masuk di bawah.')
          : kode
          ? 'Link pendaftaran ini sudah tidak berlaku. Minta link terbaru ke admin. Tim yang sudah terdaftar tetap bisa masuk di bawah.'
          : 'Masuk dengan akun ' + SEBUTAN + ' Anda. Untuk mendaftar, minta link pendaftaran ke admin.';
      } else {
        setMode('daftar');
        if (GURU && !undangOk) muatNamaGuru();
      }
      sb.auth.onAuthStateChange(function (event, session) {
        if (!session || !session.user) return;
        if (event === 'SIGNED_IN' && (aksiSaya || dariEmail) && !sedangProses) return setelahMasuk(session.user);
        if (event === 'INITIAL_SESSION') {
          /* Browser ini sudah masuk dengan akun lain: tanya dulu, jangan langsung diubah jadi akun tim */
          if (dariEmail || (!kodeOk && !undangOk)) return setelahMasuk(session.user);
          info('Anda sedang masuk', 'Browser ini sedang masuk sebagai ' + session.user.email + '. Daftarkan akun ini sebagai ' + SEBUTAN + '?', true, true);
          $('btnGabung').onclick = function () { setelahMasuk(session.user); };
        }
      });
    });
  }

  var s = document.createElement('script');
  s.src = SUPABASE_JS;
  s.onload = mulai;
  s.onerror = function () { note('Layanan belum bisa dimuat. Periksa koneksi lalu muat ulang.', true); };
  document.head.appendChild(s);
})();
