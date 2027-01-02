/* Mode trial: saat Owner berpindah tampilan (switch account), semua tombol boleh ditekan tetapi
 * TIDAK ADA yang dikirim ke database. Hasil uji coba hanya disimpan di tab ini dan hilang setelah 5 menit.
 * Aturannya tertutup: hanya fungsi baca di daftar BACA yang diteruskan; fungsi lain (termasuk yang baru) disimulasikan.
 * MODE LATIHAN (misi di js/tur.js) memakai penahan yang sama untuk SEMUA akun: berlaku di tab ini sampai ditekan "Akhiri".
 * Harus dimuat SEBELUM pustaka Supabase. */
(function () {
  'use strict';
  var OWNER = 'abdulaziez.nashir@gmail.com';
  var RAHADI = 'mahkota.to15@gmail.com';
  var UMUR = 5 * 60 * 1000;
  var SB = 'bvltmjurkgnzmwtgdaic.supabase.co';
  var BACA = ('admin_murid_absen admin_laporan_belajar guru_konfirmasi_status tahniah_daftar guru_peringkat owner_peringkat_guru guru_sertifikat_murid sertifikat_ambil sertifikat_saya sertifikat_daftar owner_online kas_ringkas kas_asal_daftar keu_kembali_daftar staf_gaji_saya keu_bonus_daftar keu_bonus_dm_daftar tugas_saya absen_status_saya absensi_bulan admin_daftar_belum_guru admin_daftar_guru_murid admin_daftar_isu admin_daftar_jadwal admin_daftar_lunas admin_daftar_menunggu_masuk_grup admin_daftar_murid_baru admin_daftar_notifikasi admin_daftar_pengajar admin_daftar_pertemuan admin_daftar_peserta_grup admin_daftar_sampah_after_sales admin_daftar_ulang_terbuka admin_detail_after_sales admin_detail_guru admin_jadwal_gelombang admin_kapasitas_halaqoh admin_log_jadwal admin_mukafaah admin_murid_periode admin_peserta_daftar_ulang admin_ringkasan admin_riwayat_bayar admin_riwayat_pendaftaran admin_statistik_daftar_ulang admin_tahap_peserta akses_saya bimbel_riwayat daftar_deal_maker daftar_ganti_admin daftar_keluar_admin data_diri_saya dm_beranda dm_bukti_path dm_daftar_aktivitas dm_daftar_lead dm_daftar_sampah dm_detail_pendaftaran dm_kelengkapan_sheet dm_omset_rincian dm_transkrip gelombang_admin grup_besar_saya guru_gaji_tambahan guru_jadwal_mingguan guru_kelas_detail guru_klaim_daftar guru_mukafaah guru_nama_daftar guru_waktu_murid hrd_daftar_lamaran hrd_proses_daftar hrd_stok_guru jadwal_murid_saya jadwal_saya keu_bukti_daftar keu_gaji_daftar keu_koreksi_daftar keu_notifikasi_saya keu_periode_daftar keu_rekening_daftar keu_saya ks_owner_daftar ks_saya murid_saya notifikasi_guru_lihat notifikasi_saya owner_admin_online owner_beranda owner_budget_iklan owner_daftar_rotasi owner_du_ragu_butir owner_kewajiban owner_omset_rincian_hal owner_periode pendaftaran_admin pendaftaran_saya pendaftaran_saya_lengkap pengajuan_daftar pengajuan_saya permintaan_saya pertemuan_saya profil_pengajar_saya profil_peserta_saya progres_juz_saya push_kunci_publik rekap_sesi_bulan rekap_tim ringkasan_mahkota sinkron_status staf_daftar staf_online_riwayat statistik_lamaran tim_anggota tim_undang_cek ustadz_cocok ustadz_terdekat owner_lihat_sebagai sesi_hari_ini rekap_sesi guru_kelas_saya absen_status_saya absensi_bulan admin_daftar_usulan_transkrip admin_ringkasan_lengkap status_pendaftaran status_pendaftaran_token rapat_akses rapat_data guru_rapat keu_rapat_daftar hrd_guru_daftar hrd_guru_detail arah_data arah_iklan arah_suara inovasi_daftar target_saya berhenti_daftar suara_saya').split(' ');
  var asli = window.fetch.bind(window);
  var cache = {}; /* jawaban baca terakhir per tampilan, dasar simulasi */

  function baca(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function tulis(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* abaikan */ } }
  /* Kunci tampilan yang sedang dibuka; '' = tampilan Owner sendiri. */
  function latihan() { return baca('mto_latihan') === '1'; }
  function umur() { return latihan() ? 24 * 60 * 60 * 1000 : UMUR; } /* latihan tidak kedaluwarsa diam-diam */
  function tampilan() {
    if (latihan()) return 'latihan';
    var t = baca('mto_tampilan');
    if (!t || t === 'owner') return '';
    if (document.body && document.body.getAttribute('data-tampilan') === 'owner') return '';
    return [t, baca('mto_pic'), baca('mto_guru'), baca('mto_hrd')].join('|');
  }
  function emailToken(token) {
    try {
      var p = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return String(JSON.parse(atob(p + '==='.slice((p.length + 3) % 4))).email || '').toLowerCase();
    } catch (e) { return ''; }
  }
  function emailSesi() {
    try { var s = JSON.parse(localStorage.getItem('sb-' + SB.split('.')[0] + '-auth-token')); return String((s && s.user && s.user.email) || '').toLowerCase(); } catch (e) { return ''; }
  }
  /* Rahadi: trial HANYA saat melihat tampilan pengajar di halaman profil. Di halaman lain ia bekerja dengan data asli. */
  function rahadiLihatGuru(email) {
    return email === RAHADI && /\/profil(\.html)?$/.test(location.pathname) && baca('mto_tampilan') === 'guru' && !!baca('mto_guru');
  }
  function aktifUntuk(email) {
    if (latihan()) return true;
    var v = tampilan();
    if (rahadiLihatGuru(email)) return true; /* selalu trial, tidak bisa dimatikan */
    return email === OWNER && !!v && baca('mto_trial_mati') !== v;
  }

  /* ---------- Catatan uji coba (kedaluwarsa 5 menit) ---------- */
  function catatan() {
    var a = [];
    try { a = JSON.parse(baca('mto_trial_data')) || []; } catch (e) { a = []; }
    return a.filter(function (x) { return Date.now() - x.w < umur(); });
  }
  function simpanCatatan(a) { tulis('mto_trial_data', a.length ? JSON.stringify(a) : null); }
  function tambah(fn, args) {
    var a = catatan();
    a.push({ v: tampilan(), f: fn, a: args || {}, w: Date.now() });
    simpanCatatan(a);
    return a[a.length - 1];
  }

  /* ---------- Tempelkan hasil uji coba ke jawaban baca ---------- */
  function iso(ms) { return new Date(ms).toISOString(); }
  function tempel(fn, data) {
    if (data == null) return data;
    var d = JSON.parse(JSON.stringify(data));
    var milik = catatan().filter(function (x) { return x.v === tampilan(); });
    milik.forEach(function (x) {
      var a = x.a, t = iso(x.w);
      if (fn === 'absen_status_saya' && d.staf) {
        if (x.f === 'absen_rencana_set') {
          var bk = Date.parse(d.tanggal + 'T' + String(a.p_mulai).slice(0, 5) + ':00+07:00');
          d.rencana = { mulai: String(a.p_mulai).slice(0, 5), selesai: String(a.p_selesai).slice(0, 5), buka_at: iso(bk), tutup_at: iso(bk + 5 * 60000) };
        }
        if (x.f === 'absen_masuk' || x.f === 'sesi_masuk') { if (!d.absen || !d.absen.masuk_at || d.absen.pulang_at) d.absen = { tanggal: d.tanggal, masuk_at: t }; }
        if (d.absen) {
          if (x.f === 'absen_pulang') d.absen.pulang_at = t;
          if (x.f === 'jeda_mulai') d.absen.jeda = { menit: (d.absen.jeda && d.absen.jeda.menit) || 0, aktif: { alasan: a.p_alasan, mulai_at: t } };
          if (x.f === 'jeda_selesai' && d.absen.jeda) d.absen.jeda.aktif = null;
        }
      }
      if (fn === 'guru_jadwal_mingguan' && d.sesi && d.kosong) tempelJadwal(d, x);
      if (fn === 'guru_konfirmasi_status' && d.bulan) {
        if (x.f === 'guru_atur_jadwal') d.belum_jam = (d.belum_jam || []).filter(function (e) { return e !== String(a.p_peserta || '').toLowerCase(); });
        if (x.f === 'guru_set_jam_kosong' || x.f === 'guru_atur_jadwal') delete d.kosong_menit; /* dihitung ulang di layar */
        if (x.f === 'guru_konfirmasi_jadwal') d.sudah = t;
      }
      if (fn === 'sesi_hari_ini' && d.sesi) d.sesi.forEach(function (s) {
        if (x.f === 'sesi_masuk' && s.no === a.p_no) { s.masuk_at = t; s.keluar_at = null; }
        if (x.f === 'sesi_keluar' && s.no === a.p_no) s.keluar_at = t;
      });
      if (fn === 'pengajuan_saya' && Array.isArray(d)) {
        if (x.f === 'pengajuan_buat') d.unshift({ id: -x.w, jenis: a.p_jenis, tanggal_mulai: a.p_mulai, tanggal_selesai: a.p_selesai, jam: a.p_jam, alasan: a.p_alasan, pengganti: a.p_pengganti, tugas_diserahkan: a.p_tugas, status: 'menunggu' });
        if (x.f === 'pengajuan_batal') d.forEach(function (p) { if (p.id === a.p_id) p.status = 'dibatalkan'; });
      }
      if (fn === 'tugas_saya' && d.tugas) {
        if (x.f === 'tambahan_buat') d.tambahan = (d.tambahan || []).concat([{ id: -x.w, nama: a.p_nama, prioritas: a.p_prioritas, tanggal: a.p_tanggal || d.tanggal }]);
        var daftar = x.f === 'tugas_set_status' ? d.tugas : (x.f === 'tambahan_status' ? d.tambahan || [] : null);
        if (daftar) daftar.forEach(function (tg) {
          if (tg.id === (x.f === 'tugas_set_status' ? a.p_tugas : a.p_id)) Object.assign(tg, hasilTugas(x));
        });
      }
    });
    return d;
  }
  /* Jadwal guru: jam kosong dan perubahan jam murid yang diuji coba ikut tampil. */
  function tempelJadwal(d, x) {
    var a = x.a;
    if (x.f === 'guru_set_jam_kosong') {
      d.kosong = d.kosong.filter(function (k) { return Number(k.hari) !== a.p_hari; })
        .concat((a.p_rentang || []).map(function (r) { return { hari: a.p_hari, mulai: r.mulai, selesai: r.selesai }; }));
    }
    if (x.f === 'guru_atur_jadwal') {
      var sama = function (e) { return String(e || '').toLowerCase() === String(a.p_peserta || '').toLowerCase(); };
      var lama = d.sesi.filter(function (s) { return sama(s.peserta_email); })[0], tg = (d.menunggu || []).filter(function (m) { return sama(m.email); })[0], org = lama || tg;
      if (org) {
        d.menunggu = (d.menunggu || []).filter(function (m) { return !sama(m.email); });
        d.sesi = d.sesi.filter(function (s) { return !sama(s.peserta_email); }).concat((a.p_sesi || []).map(function (s) {
          return { hari: s.hari, jam: s.jam, menit: lama ? lama.menit : ({ gold: 20, platinum: 30 }[org.kelas] || 10), peserta_email: a.p_peserta, nama: org.nama, kelas: org.kelas };
        }));
      }
    }
    if (x.f === 'guru_koreksi_sesi') d.sesi.forEach(function (s) {
      if (s.peserta_email === a.p_peserta && (a.p_hari == null || Number(s.hari) === a.p_hari)) s.jam = a.p_jam;
    });
    if (x.f === 'guru_ubah_waktu') d.sesi.forEach(function (s) {
      if (s.peserta_email === a.p_peserta && Number(s.hari) === a.p_hari_lama) { s.hari = a.p_hari_baru; s.jam = a.p_jam; }
    });
  }
  function hasilTugas(x) {
    var s = x.a.p_status, t = iso(x.w);
    return { status: s === 'reset' ? null : s, mulai_at: s === 'On Progress' ? t : null, selesai_at: s === 'Done' ? t : null, alasan: x.a.p_alasan || null };
  }
  /* Jawaban tiruan untuk aksi: bentuknya mengikuti yang dibaca halaman. */
  function jawabanAksi(fn, x) {
    var c = cache[tampilan()] || {};
    if (/^(absen_masuk|absen_pulang|jeda_mulai|jeda_selesai)$/.test(fn)) return tempel('absen_status_saya', c.absen_status_saya) || null;
    if (/^sesi_(masuk|keluar)$/.test(fn)) return tempel('sesi_hari_ini', c.sesi_hari_ini) || null;
    if (fn === 'pengajuan_batal') return tempel('pengajuan_saya', c.pengajuan_saya) || [];
    if (fn === 'tugas_set_status' || fn === 'tambahan_status') return hasilTugas(x);
    if (fn === 'ks_isi' || fn === 'ks_tolak' || fn === 'ks_nego' || fn === 'ks_nego_tarik') return c.ks_saya || null;
    if (/^ks_owner_/.test(fn)) return c.ks_owner_daftar || null;
    /* Aksi lain: cukup "berhasil" dengan nomor palsu (negatif, tidak mungkin ada di database). */
    return { ok: true, id: -x.w, pendaftaran_id: -x.w, nama: (x.a.p_data && x.a.p_data.nama) || '', kurang: [] };
  }

  function jawab(isi, status) { return new Response(JSON.stringify(isi), { status: status || 200, headers: { 'Content-Type': 'application/json' } }); }

  window.fetch = function (input, init) {
    var url, metode, kepala;
    try {
      url = new URL(typeof input === 'string' ? input : (input.url || String(input)), location.href);
    } catch (e) { return asli(input, init); }
    if (url.hostname !== SB) return asli(input, init);
    init = init || {};
    metode = String(init.method || input.method || 'GET').toUpperCase();
    kepala = new Headers(init.headers || input.headers || {});
    var email = emailToken((kepala.get('authorization') || '').replace(/^Bearer /i, '')) || emailSesi();
    if (!aktifUntuk(email)) return asli(input, init);

    var p = url.pathname, args = {};
    try { if (typeof init.body === 'string') args = JSON.parse(init.body) || {}; } catch (e) { args = {}; }
    var rpc = /^\/rest\/v1\/rpc\/([a-z0-9_]+)$/.exec(p);
    if (rpc) {
      var fn = rpc[1], efektif = fn === 'owner_lihat_sebagai' ? args.p_fungsi : fn;
      /* Contoh soal terpandu (js/contoh.js): halaman diberi murid contoh, bukan murid sungguhan. */
      var cth = latihan() && window.MTO_CONTOH ? window.MTO_CONTOH.data(efektif, fn === 'owner_lihat_sebagai' ? args.p_args : args) : null;
      if (cth !== null && cth !== undefined) return Promise.resolve(jawab(tempel(efektif, cth)));
      if (fn === 'admin_cuti_pindah_periode' && args.p_terapkan === false && !latihan()) return asli(input, init); /* hanya melihat, tidak mengubah */
      if (BACA.indexOf(fn) !== -1 && BACA.indexOf(efektif) !== -1) {
        return asli(input, init).then(function (r) {
          if (!r.ok || !/^(absen_status_saya|sesi_hari_ini|pengajuan_saya|tugas_saya|ks_saya|ks_owner_daftar|guru_jadwal_mingguan|guru_konfirmasi_status)$/.test(efektif)) return r;
          return r.clone().json().then(function (d) {
            (cache[tampilan()] = cache[tampilan()] || {})[efektif] = d;
            return jawab(tempel(efektif, d), r.status);
          }, function () { return r; });
        });
      }
      if (/^(staf_denyut|staf_keluar)$/.test(fn)) return latihan() ? asli(input, init) : Promise.resolve(jawab(null)); /* tanda online: saat latihan tetap dikirim */
      var x = tambah(fn, args);
      beriTahu();
      setTimeout(function () { window.dispatchEvent(new CustomEvent('mto:aksi')); }, 0);
      return Promise.resolve(jawab(jawabanAksi(fn, x)));
    }
    if (metode === 'GET' || metode === 'HEAD' || metode === 'OPTIONS') return asli(input, init);
    if (p === '/auth/v1/logout') { tulis('mto_latihan', null); tulis('mto_contoh', null); tulis('mto_trial_data', null); return asli(input, init); } /* keluar akun = latihan berakhir */
    if (p === '/auth/v1/token') return asli(input, init);
    /* Data akun (sandi, nama, foto): ditolak terang-terangan; jawaban tiruan akan merusak sesi masuk. */
    if (/^\/auth\/v1\//.test(p)) { beriTahu(); return Promise.resolve(jawab({ code: 400, msg: 'Mode latihan/trial: data akun tidak diubah.', message: 'Mode latihan/trial: data akun tidak diubah.' }, 400)); }
    if (/^\/storage\/v1\/object\/(sign|list)\//.test(p)) return asli(input, init);
    beriTahu();
    var tunggal = /vnd\.pgrst\.object/.test(kepala.get('accept') || '');
    if (/^\/functions\/v1\//.test(p)) return Promise.resolve(jawab({ ok: true, purchase: 'trial' }));
    return Promise.resolve(jawab(/^\/rest\/v1\//.test(p) ? (tunggal ? {} : []) : {}));
  };

  /* Notifikasi HP diatur di perangkat sendiri, bukan di database: ikut ditahan. */
  if (window.PushManager && window.PushSubscription) {
    var daftarAsli = PushManager.prototype.subscribe, cabutAsli = PushSubscription.prototype.unsubscribe;
    PushManager.prototype.subscribe = function () {
      if (aktifUntuk(emailSesi())) return Promise.reject(new Error('Mode trial: notifikasi HP tidak diubah.'));
      return daftarAsli.apply(this, arguments);
    };
    PushSubscription.prototype.unsubscribe = function () {
      if (aktifUntuk(emailSesi())) { beriTahu(); return Promise.resolve(true); }
      return cabutAsli.apply(this, arguments);
    };
  }
  /* Halaman yang dipulihkan tombol Back memuat ulang, supaya status trial sesuai tampilan sekarang. */
  window.addEventListener('pageshow', function (e) { if (e.persisted && (latihan() || emailSesi() === OWNER || emailSesi() === RAHADI)) location.reload(); });

  /* ---------- Tanda mode: pil kecil di pojok, ditekan = membesar ----------
   * Aturan yang dipakai:
   * - selalu terlihat, tidak bisa ditutup habis; hanya dikecilkan supaya tidak menutupi isi;
   * - warna + ikon + tulisan (tidak mengandalkan warna saja): kuning = percobaan, merah = data asli;
   * - mengecil sendiri saat halaman digulir atau bagian lain disentuh; ruang bawah halaman ditambah agar isi terakhir tetap terjangkau. */
  var kotak, pil, pilTeks, panel, judul, teks, kabar, tombolHapus, tombolMati, buka = false, gulir = 0, pesanSampai = 0;
  function beriTahu() { pesanSampai = Date.now() + 3500; gambar(); setTimeout(gambar, 3600); }
  function el(tag, isi, kelas) { var e = document.createElement(tag); if (isi) e.textContent = isi; if (kelas) e.className = kelas; return e; }
  function isi(e, s) { if (e.textContent !== s) e.textContent = s; }
  function aturBuka(v, fokus) {
    if (!kotak || buka === v) return;
    buka = v; gulir = window.pageYOffset; kotak.classList.toggle('mt-buka', v); panel.hidden = !v; pil.hidden = v;
    if (fokus) (v ? panel.querySelector('.mt-kecil') : pil).focus({ preventScroll: true });
  }
  function pasang() {
    if (kotak || !document.body) return;
    document.head.appendChild(el('style',
      '#mtoTrial{position:fixed;left:12px;right:12px;bottom:calc(72px + env(safe-area-inset-bottom));z-index:2147483000;display:flex;justify-content:flex-end;pointer-events:none;transform:translateY(var(--mto-geser,0px));font:600 13px/1.35 Inter,-apple-system,system-ui,sans-serif;--mt-latar:#FFE9A8;--mt-tepi:#8A6100;--mt-teks:#3D2B00}' +
      '#mtoTrial.mt-asli{--mt-latar:#B3261E;--mt-tepi:#7A130D;--mt-teks:#fff}' +
      '#mtoTrial[hidden],#mtoTrial [hidden]{display:none!important}' +
      '#mtoTrial .mt-pil,#mtoTrial .mt-panel{pointer-events:auto;background:var(--mt-latar);color:var(--mt-teks);border:1px solid var(--mt-tepi);box-shadow:0 4px 14px rgba(0,0,0,.2)}' +
      '#mtoTrial button{font:inherit;cursor:pointer;min-height:44px}' +
      '#mtoTrial .mt-pil{display:inline-flex;align-items:center;gap:7px;padding:0 14px;border-radius:999px;font-variant-numeric:tabular-nums}' +
      '#mtoTrial .mt-panel{box-sizing:border-box;width:100%;max-width:340px;border-radius:16px;padding:6px 6px 10px 14px}' +
      '#mtoTrial .mt-atas{display:flex;align-items:center;justify-content:space-between;gap:8px}' +
      '#mtoTrial .mt-atas b{font-size:15px}' +
      '#mtoTrial .mt-kecil{border:0;background:none;color:inherit;padding:0 10px;text-decoration:underline;text-underline-offset:3px}' +
      '#mtoTrial p{margin:0 8px 10px 0;font-weight:500}' +
      '#mtoTrial .mt-aksi{display:flex;gap:8px;padding-right:8px}' +
      '#mtoTrial .mt-aksi button{flex:1;padding:0 10px;border-radius:12px;border:1px solid var(--mt-tepi);background:#fff;color:#1D1D1F}' +
      '#mtoTrial button:focus-visible{outline:3px solid #1D1D1F;outline-offset:2px}' +
      '#mtoTrial .mt-kabar{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}' +
      'body.mto-ada-pil::after{content:"";display:block;height:60px}' +
      '@media (min-width:900px){#mtoTrial{left:auto;right:20px;bottom:20px;width:340px}}' +
      '@media print{#mtoTrial{display:none}}' +
      'body.mto-trial .ts-lihat-banner,body.mto-trial .hp-lihat,body.mto-trial .lg-banner small{display:none}'));
    kotak = el('div'); kotak.id = 'mtoTrial'; kotak.hidden = true; kotak.setAttribute('role', 'region'); kotak.setAttribute('aria-label', 'Mode tampilan');
    pil = el('button', '', 'mt-pil'); pil.type = 'button'; pil.setAttribute('aria-expanded', 'false'); pil.setAttribute('aria-controls', 'mtoTrialPanel');
    pilTeks = el('span'); pil.appendChild(pilTeks);
    panel = el('div', '', 'mt-panel'); panel.id = 'mtoTrialPanel'; panel.hidden = true;
    var atas = el('div', '', 'mt-atas'), kecil = el('button', 'Kecilkan', 'mt-kecil'), aksi = el('div', '', 'mt-aksi');
    judul = el('b'); teks = el('p'); kabar = el('span', '', 'mt-kabar'); kabar.setAttribute('role', 'status');
    tombolHapus = el('button', 'Hapus hasil coba'); tombolMati = el('button');
    kecil.type = tombolHapus.type = tombolMati.type = 'button';
    atas.appendChild(judul); atas.appendChild(kecil); aksi.appendChild(tombolHapus); aksi.appendChild(tombolMati);
    panel.appendChild(atas); panel.appendChild(teks); panel.appendChild(aksi);
    kotak.appendChild(pil); kotak.appendChild(panel); kotak.appendChild(kabar);
    pil.addEventListener('click', function () { aturBuka(true, true); });
    kecil.addEventListener('click', function () { aturBuka(false, true); });
    document.addEventListener('pointerdown', function (e) { if (buka && !kotak.contains(e.target)) aturBuka(false); }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && buka) aturBuka(false, kotak.contains(document.activeElement)); });
    window.addEventListener('scroll', function () { if (buka && Math.abs(window.pageYOffset - gulir) > 40) aturBuka(false); }, { passive: true });
    tombolHapus.addEventListener('click', function () {
      if (latihan()) { aturBuka(false); window.dispatchEvent(new CustomEvent('mto:misi')); return; }
      simpanCatatan([]); location.reload();
    });
    tombolMati.addEventListener('click', function () {
      if (latihan()) { akhiriLatihan(); return; }
      if (baca('mto_trial_mati') === tampilan()) tulis('mto_trial_mati', null);
      else if (window.confirm('Matikan mode trial di tampilan ini? Tombol yang bisa dipakai akan mengubah DATA ASLI.')) { tulis('mto_trial_mati', tampilan()); simpanCatatan([]); }
      else return;
      location.reload();
    });
    document.body.appendChild(kotak);
  }
  /* Isi pil dan panel. Pertama kali di tab ini dibuka lebar supaya artinya diketahui, sesudah itu selalu kecil. */
  function tampilkan(o) {
    kotak.hidden = !!o.sembunyi;
    document.body.classList.toggle('mto-ada-pil', !o.sembunyi);
    if (o.sembunyi) { aturBuka(false); return; }
    var baru = Date.now() < pesanSampai;
    kotak.classList.toggle('mt-asli', !!o.asli);
    isi(pilTeks, baru ? '✓ Tidak disimpan' : o.pil);
    pil.setAttribute('aria-label', o.judul + '. Buka keterangan');
    isi(judul, o.judul); isi(teks, o.teks);
    isi(kabar, baru ? 'Percobaan: tidak dikirim ke database.' : '');
    tombolHapus.hidden = !o.kiri; if (o.kiri) isi(tombolHapus, o.kiri);
    tombolMati.hidden = !o.kanan; isi(tombolMati, o.kanan || '');
    var kenal = 'mto_trial_kenal_' + (o.asli ? 'asli' : 'coba');
    if (!baca(kenal) && !document.querySelector('dialog[open]')) { tulis(kenal, '1'); aturBuka(true); }
  }
  function mulaiLatihan() { simpanCatatan([]); tulis('mto_latihan', '1'); if (latihan()) location.reload(); }
  function akhiriLatihan() { simpanCatatan([]); tulis('mto_contoh', null); tulis('mto_latihan', null); location.reload(); }
  var jumlahLalu = null, tampilanLalu = null;
  function gambar() {
    pasang();
    if (!kotak) return;
    if (latihan()) {
      document.body.classList.add('mto-trial');
      tampilkan({
        sembunyi: !!(window.MTO_CONTOH && window.MTO_CONTOH.tampil()), /* petunjuk contoh soal sedang tampil; selain itu tanda latihan wajib terlihat */
        pil: '✎ Latihan', judul: '✎ Mode latihan', teks: 'Semua tombol boleh dicoba. Tidak ada yang disimpan.', kiri: 'Misi', kanan: 'Akhiri latihan'
      });
      return;
    }
    var v = tampilan(), owner = emailSesi() === OWNER, rahadi = rahadiLihatGuru(emailSesi()), boleh = owner || rahadi;
    var a = catatan();
    /* Pindah tampilan di halaman yang sama: muat ulang supaya hasil uji coba tidak tertinggal di layar. */
    if (owner && tampilanLalu !== null && tampilanLalu !== v && a.length) {
      if (!v) simpanCatatan([]);
      location.reload(); return;
    }
    tampilanLalu = v;
    if (!v || !boleh) { if (a.length) simpanCatatan([]); a = []; jumlahLalu = null; }
    /* Ada uji coba yang habis umurnya: buang lalu muat ulang supaya layar kembali ke data asli. */
    if (jumlahLalu !== null && a.length < jumlahLalu) { jumlahLalu = a.length; simpanCatatan(a); location.reload(); return; }
    jumlahLalu = a.length;
    document.body.classList.toggle('mto-trial', aktifUntuk(emailSesi()));
    if (!(boleh && v)) { tampilkan({ sembunyi: true }); return; }
    var on = aktifUntuk(emailSesi()), sisa = a.length ? Math.ceil((a[0].w + UMUR - Date.now()) / 1000) : 0;
    var jam = Math.floor(sisa / 60) + ':' + ('0' + sisa % 60).slice(-2);
    tampilkan(on
      ? { pil: a.length ? '⚗ Trial ' + jam : '⚗ Trial', judul: '⚗ Mode trial', teks: 'Tombol boleh dicoba, tidak ada yang disimpan.' + (a.length ? ' Hasil coba hilang dalam ' + jam + '.' : ''), kiri: a.length ? 'Hapus hasil coba' : '', kanan: owner ? 'Pakai data asli' : '' }
      : { asli: true, pil: '⚠ Data asli', judul: '⚠ Data asli', teks: 'Mode trial mati. Tombol yang ditekan mengubah data sungguhan.', kanan: 'Nyalakan trial' });
  }
  window.MTO_TRIAL = {
    aktif: function () { return aktifUntuk(emailSesi()); },
    latihan: latihan, mulai: mulaiLatihan, akhiri: akhiriLatihan,
    /* Untuk contoh soal: menyalakan latihan / mengosongkan hasil tanpa memuat ulang halaman. */
    nyalakan: function () { tulis('mto_latihan', '1'); }, bersih: function () { if (latihan()) simpanCatatan([]); },
    daftar: function () { return latihan() ? catatan().filter(function (x) { return x.v === 'latihan'; }) : []; },
    /* Hapus satu hasil latihan (w = waktunya) atau semua; halaman dimuat ulang supaya layar ikut kembali. */
    hapus: function (w) { if (!latihan()) return; simpanCatatan(w ? catatan().filter(function (x) { return x.w !== w; }) : []); location.reload(); }
  };
  setInterval(gambar, 1000);
})();
