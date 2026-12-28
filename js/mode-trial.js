/* Mode trial: saat Owner berpindah tampilan (switch account), semua tombol boleh ditekan tetapi
 * TIDAK ADA yang dikirim ke database. Hasil uji coba hanya disimpan di tab ini dan hilang setelah 5 menit.
 * Aturannya tertutup: hanya fungsi baca di daftar BACA yang diteruskan; fungsi lain (termasuk yang baru) disimulasikan.
 * MODE LATIHAN (misi di js/tur.js) memakai penahan yang sama untuk SEMUA akun: berlaku di tab ini sampai ditekan "Akhiri".
 * Harus dimuat SEBELUM pustaka Supabase. */
(function () {
  'use strict';
  var OWNER = 'abdulaziez.nashir@gmail.com';
  var UMUR = 5 * 60 * 1000;
  var SB = 'bvltmjurkgnzmwtgdaic.supabase.co';
  var BACA = ('keu_kembali_daftar staf_gaji_saya keu_bonus_daftar tugas_saya absen_status_saya absensi_bulan admin_daftar_belum_guru admin_daftar_guru_murid admin_daftar_isu admin_daftar_jadwal admin_daftar_lunas admin_daftar_menunggu_masuk_grup admin_daftar_murid_baru admin_daftar_notifikasi admin_daftar_pengajar admin_daftar_pertemuan admin_daftar_peserta_grup admin_daftar_sampah_after_sales admin_daftar_ulang_terbuka admin_detail_after_sales admin_detail_guru admin_jadwal_gelombang admin_kapasitas_halaqoh admin_log_jadwal admin_mukafaah admin_murid_periode admin_peserta_daftar_ulang admin_ringkasan admin_riwayat_bayar admin_riwayat_pendaftaran admin_statistik_daftar_ulang admin_tahap_peserta akses_saya bimbel_riwayat daftar_deal_maker daftar_ganti_admin daftar_keluar_admin data_diri_saya dm_beranda dm_bukti_path dm_daftar_aktivitas dm_daftar_lead dm_daftar_sampah dm_detail_pendaftaran dm_kelengkapan_sheet dm_omset_rincian dm_transkrip gelombang_admin grup_besar_saya guru_gaji_tambahan guru_jadwal_mingguan guru_kelas_detail guru_klaim_daftar guru_mukafaah guru_nama_daftar guru_waktu_murid hrd_daftar_lamaran jadwal_murid_saya jadwal_saya keu_bukti_daftar keu_gaji_daftar keu_koreksi_daftar keu_notifikasi_saya keu_periode_daftar keu_rekening_daftar keu_saya ks_owner_daftar ks_saya murid_saya notifikasi_guru_lihat notifikasi_saya owner_admin_online owner_beranda owner_budget_iklan owner_daftar_rotasi owner_du_ragu_butir owner_kewajiban owner_omset_rincian_hal owner_periode pendaftaran_admin pendaftaran_saya pendaftaran_saya_lengkap pengajuan_daftar pengajuan_saya permintaan_saya pertemuan_saya profil_pengajar_saya profil_peserta_saya progres_juz_saya push_kunci_publik rekap_sesi_bulan rekap_tim ringkasan_mahkota sinkron_status staf_daftar staf_online_riwayat statistik_lamaran tim_anggota tim_undang_cek ustadz_cocok ustadz_terdekat owner_lihat_sebagai sesi_hari_ini rekap_sesi guru_kelas_saya absen_status_saya absensi_bulan admin_daftar_usulan_transkrip admin_ringkasan_lengkap status_pendaftaran status_pendaftaran_token rapat_akses rapat_data guru_rapat keu_rapat_daftar').split(' ');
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
  function aktifUntuk(email) { if (latihan()) return true; var v = tampilan(); return email === OWNER && !!v && baca('mto_trial_mati') !== v; }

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
        if (x.f === 'absen_masuk' || x.f === 'sesi_masuk') { if (!d.absen || !d.absen.masuk_at) d.absen = { tanggal: d.tanggal, masuk_at: t }; }
        if (d.absen) {
          if (x.f === 'absen_pulang') d.absen.pulang_at = t;
          if (x.f === 'jeda_mulai') d.absen.jeda = { menit: (d.absen.jeda && d.absen.jeda.menit) || 0, aktif: { alasan: a.p_alasan, mulai_at: t } };
          if (x.f === 'jeda_selesai' && d.absen.jeda) d.absen.jeda.aktif = null;
        }
      }
      if (fn === 'guru_jadwal_mingguan' && d.sesi && d.kosong) tempelJadwal(d, x);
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
    if (fn === 'ks_isi' || fn === 'ks_tolak') return c.ks_saya || null;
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
      var cth = latihan() && window.MTO_CONTOH && window.MTO_CONTOH.data(efektif, fn === 'owner_lihat_sebagai' ? args.p_args : args);
      if (cth) return Promise.resolve(jawab(tempel(efektif, cth)));
      if (BACA.indexOf(fn) !== -1 && BACA.indexOf(efektif) !== -1) {
        return asli(input, init).then(function (r) {
          if (!r.ok || !/^(absen_status_saya|sesi_hari_ini|pengajuan_saya|tugas_saya|ks_saya|ks_owner_daftar|guru_jadwal_mingguan)$/.test(efektif)) return r;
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
  window.addEventListener('pageshow', function (e) { if (e.persisted && (latihan() || emailSesi() === OWNER)) location.reload(); });

  /* ---------- Spanduk ---------- */
  var bar, teks, tombolHapus, tombolMati, pesanSampai = 0;
  function beriTahu() { pesanSampai = Date.now() + 3500; gambar(); }
  function el(tag, isi) { var e = document.createElement(tag); if (isi) e.textContent = isi; return e; }
  function pasang() {
    if (bar || !document.body) return;
    var css = el('style', '#mtoTrial{position:fixed;left:12px;right:12px;bottom:calc(72px + env(safe-area-inset-bottom));z-index:2147483000;max-width:520px;margin:0 auto;display:flex;align-items:center;gap:6px;padding:6px 6px 6px 12px;border-radius:14px;background:#1D1D1F;color:#fff;font:600 12px/1.3 -apple-system,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)}#mtoTrial[hidden]{display:none}body.mto-trial .ts-lihat-banner,body.mto-trial .hp-lihat,body.mto-trial .lg-banner small{display:none}#mtoTrial span{flex:1;min-width:0}#mtoTrial button{min-height:40px;flex:none;padding:0 10px;border-radius:999px;border:1px solid #6E6E73;background:transparent;color:#fff;font:inherit;cursor:pointer}');
    document.head.appendChild(css);
    bar = el('div'); bar.id = 'mtoTrial'; bar.setAttribute('role', 'status'); bar.hidden = true;
    teks = el('span'); tombolHapus = el('button', 'Hapus'); tombolMati = el('button');
    tombolHapus.type = tombolMati.type = 'button';
    tombolHapus.addEventListener('click', function () {
      if (latihan()) { window.dispatchEvent(new CustomEvent('mto:misi')); return; }
      simpanCatatan([]); location.reload();
    });
    tombolMati.addEventListener('click', function () {
      if (latihan()) { akhiriLatihan(); return; }
      if (baca('mto_trial_mati') === tampilan()) tulis('mto_trial_mati', null);
      else if (window.confirm('Matikan mode trial di tampilan ini? Tombol yang bisa dipakai akan mengubah DATA ASLI.')) { tulis('mto_trial_mati', tampilan()); simpanCatatan([]); }
      else return;
      location.reload();
    });
    bar.appendChild(teks); bar.appendChild(tombolHapus); bar.appendChild(tombolMati);
    document.body.appendChild(bar);
  }
  function mulaiLatihan() { simpanCatatan([]); tulis('mto_latihan', '1'); if (latihan()) location.reload(); }
  function akhiriLatihan() { simpanCatatan([]); tulis('mto_contoh', null); tulis('mto_latihan', null); location.reload(); }
  var jumlahLalu = null, tampilanLalu = null;
  function gambar() {
    pasang();
    if (!bar) return;
    if (latihan()) {
      bar.hidden = !!(window.MTO_CONTOH && window.MTO_CONTOH.tampil()); /* petunjuk contoh soal sedang tampil; selain itu tanda latihan wajib terlihat */
      document.body.classList.add('mto-trial');
      teks.textContent = Date.now() < pesanSampai ? 'Latihan: tidak dikirim ke database.' : 'MODE LATIHAN: tidak disimpan.';
      tombolHapus.hidden = false; tombolHapus.textContent = 'Misi'; tombolMati.textContent = 'Akhiri';
      return;
    }
    var v = tampilan(), owner = emailSesi() === OWNER;
    var a = catatan();
    /* Pindah tampilan di halaman yang sama: muat ulang supaya hasil uji coba tidak tertinggal di layar. */
    if (owner && tampilanLalu !== null && tampilanLalu !== v && a.length) {
      if (!v) simpanCatatan([]);
      location.reload(); return;
    }
    tampilanLalu = v;
    if (!v || !owner) { if (a.length) simpanCatatan([]); a = []; jumlahLalu = null; }
    /* Ada uji coba yang habis umurnya: buang lalu muat ulang supaya layar kembali ke data asli. */
    if (jumlahLalu !== null && a.length < jumlahLalu) { jumlahLalu = a.length; simpanCatatan(a); location.reload(); return; }
    jumlahLalu = a.length;
    bar.hidden = !(owner && v);
    document.body.classList.toggle('mto-trial', aktifUntuk(emailSesi()));
    if (bar.hidden) return;
    var on = aktifUntuk(OWNER), sisa = a.length ? Math.ceil((a[0].w + UMUR - Date.now()) / 1000) : 0;
    teks.textContent = !on ? 'Mode trial MATI. Ini data asli.'
      : (Date.now() < pesanSampai ? 'Uji coba: tidak dikirim ke database.'
        : 'Mode trial: tidak disimpan.' + (a.length ? ' Hilang dalam ' + Math.floor(sisa / 60) + ':' + ('0' + sisa % 60).slice(-2) : ''));
    tombolHapus.hidden = !a.length;
    tombolMati.textContent = on ? 'Data asli' : 'Nyalakan trial';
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
