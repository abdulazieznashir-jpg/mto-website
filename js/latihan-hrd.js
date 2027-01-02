/* Contoh soal praktik panel HRD (hrd.html). Mesin: js/latihan.js. Semua orang di sini KARANGAN:
 * berkas ini bisa dibaca publik, jangan tulis data asli. Ubah soal di daftar SOAL di bawah. */
(function () {
  'use strict';
  var L = window.MTO_LATIHAN;
  if (!L) return;
  var cari = L.cari, diketik = 0;
  document.addEventListener('input', function () { diketik = Date.now(); }, true);
  /* Admin Medsos memakai halaman yang sama tanpa daftar pelamar: perannya diingat saat latihan dimulai. */
  function medsos() { var b = document.getElementById('hpTabPelamar'); try { if (sessionStorage.getItem('mto_latihan') === '1') return sessionStorage.getItem('mto_lat_peran') === 'medsos'; } catch (e) { /* abaikan */ } return !!b && b.hidden; }
  function $(id) { return document.getElementById(id); }
  function lalu(hari) { return new Date(Date.now() - hari * 86400000 - 3600000).toISOString(); }

  /* ---------- Data karangan ---------- */
  function orang(id, jenis, nama, jk, status, hari, lain) {
    var o = { id: id, jenis: jenis, nama: nama + ' (contoh)', wa: '62812000000' + id, data: { 'Jenis Kelamin': jk, 'Kesediaan mengajar malam': 'Bisa' }, status: status, dibuat_at: lalu(hari), status_diubah_at: lalu(hari), tahap2: null, tahap2_at: null };
    Object.keys(lain || {}).forEach(function (k) { o[k] = lain[k]; });
    return o;
  }
  function dunia(soal) {
    var d = {
      lamaran: [
        orang(1, 'pengajar_1', 'Ahmad', 'IKHWAN', 'tahap2', 10, { tahap2: { 'Juz hafalan': '10' }, tahap2_at: lalu(9) }),
        orang(2, 'pengajar_1', 'Budi', 'IKHWAN', 'diproses', 5, { data: { 'Jenis Kelamin': 'IKHWAN', 'Kesediaan mengajar malam': 'Tidak bisa' } }),
        orang(3, 'pengajar_1', 'Citra', 'AKHWAT', 'diproses', 1),
        orang(4, 'pengajar_2', 'Dewi', 'AKHWAT', 'diterima', 2),
        orang(5, 'koordinator', 'Euis', 'AKHWAT', 'diproses', 9),
        orang(6, 'pengajar_2', 'Fajar', 'IKHWAN', 'interview', 9)
      ],
      proses: [{ lamaran_id: 6, tahap: 'trial', tahap_sejak: lalu(9), nilai: {}, pj: null, catatan: null, alasan: null }],
      stok: { target: 15, bisa_ubah_target: false, aktif: 12, belum_isi_jadwal: 4, malam_ikhwan: 3, malam_akhwat: 5,
        tanpa_murid: [{ nama: 'Ustadz Hasan (contoh)', jk: 'L', slot_malam: true, isi_jadwal: true }, { nama: 'Ustadzah Nur (contoh)', jk: 'P', slot_malam: false, isi_jadwal: true }, { nama: 'Ustadzah Sari (contoh)', jk: 'P', slot_malam: false, isi_jadwal: false }] },
      guru: [
        { email: 'hasan@contoh.invalid', nama: 'Ustadz Hasan (contoh)', jk: 'L', aktif: true, murid: 0, isi_jadwal: true, slot_malam: true, wa: '628120000101' },
        { email: 'nur@contoh.invalid', nama: 'Ustadzah Nur (contoh)', jk: 'P', aktif: true, murid: 0, isi_jadwal: true, slot_malam: false, wa: null },
        { email: 'sari@contoh.invalid', nama: 'Ustadzah Sari (contoh)', jk: 'P', aktif: true, murid: 0, isi_jadwal: false, slot_malam: false, wa: null }
      ],
      absen: null, rencana: null,
      tugas: [
        { id: 1, siklus: 'harian', nama: 'Balas pelamar yang menunggu (contoh)', keterangan: 'Lihat daftar Perlu tindakan.', status: null },
        { id: 2, siklus: 'harian', nama: 'Cari guru akhwat (contoh)', keterangan: 'Laporkan jumlah guru yang siap.', status: null }
      ]
    };
    if (soal && soal.siapkan) soal.siapkan(d);
    return d;
  }
  function hhmm(ms) { return new Date(ms + 7 * 3600000).toISOString().slice(11, 16); }
  function salin(x) { return JSON.parse(JSON.stringify(x)); }
  function satu(a, id) { return a.filter(function (x) { return x.id === id; })[0]; }
  /* Jawaban pengganti database selama latihan; undefined = biarkan halaman membaca seperti biasa. */
  function jawab(d, fn, a) {
    var kini = Date.now(), tanggal = new Date(kini + 7 * 3600000).toISOString().slice(0, 10);
    function status() { return { staf: { nama: 'Ustadzah Contoh', peran: medsos() ? 'medsos' : 'hrd', fleksibel: true }, owner: false, tanggal: tanggal, sekarang: new Date().toISOString(), absen: d.absen, rencana: d.rencana }; }
    if (fn === 'hrd_daftar_lamaran') return salin(d.lamaran);
    if (fn === 'hrd_proses_daftar') return salin(d.proses);
    if (fn === 'hrd_stok_guru') return salin(d.stok);
    if (fn === 'hrd_proses_simpan') {
      var x = satu(d.lamaran, a.p_id), p = d.proses.filter(function (q) { return q.lamaran_id === a.p_id; })[0];
      if (!p) { p = { lamaran_id: a.p_id, tahap: x.status === 'diterima' ? 'lulus' : 'seleksi', tahap_sejak: x.status_diubah_at, nilai: {}, pj: null, catatan: null, alasan: null }; d.proses.push(p); }
      if (a.p_catatan != null) p.catatan = a.p_catatan;
      if (a.p_pj != null) p.pj = a.p_pj;
      if (a.p_nilai) p.nilai = a.p_nilai;
      if (a.p_tahap) {
        p.tahap = a.p_tahap; p.tahap_sejak = new Date().toISOString(); p.alasan = a.p_alasan || null;
        x.status = /^(tidak_lolos|mundur)$/.test(a.p_tahap) ? 'tidak_lolos' : /^(lulus|guru)$/.test(a.p_tahap) ? 'diterima' : a.p_tahap === 'seleksi' ? 'diproses' : 'interview';
      }
      return { proses: salin(p), status: x.status };
    }
    if (fn === 'hrd_ubah_status') { var y = satu(d.lamaran, a.p_id); y.status = a.p_status; y.status_diubah_at = new Date().toISOString(); return { id: y.id, status: y.status }; }
    if (fn === 'hrd_guru_daftar') return salin(d.guru);
    var gr = d.guru.filter(function (x) { return x.email === a.p_email; })[0];
    if (fn === 'hrd_guru_detail') { var r = salin(gr); r.murid = []; r.jadwal = []; r.kosong = []; r.gelombang = []; r.selesai = 0; r.kapasitas_menit = null; r.owner = false; return r; }
    if (fn === 'hrd_guru_simpan') { gr.wa = a.p_wa || null; gr.jk = a.p_jk; gr.catatan = a.p_catatan; return {}; }
    if (fn === 'hrd_guru_aktif') { gr.aktif = a.p_aktif; gr.alasan_nonaktif = a.p_alasan; d.stok.tanpa_murid = d.stok.tanpa_murid.filter(function (x) { return a.p_aktif || x.nama !== gr.nama; }); return {}; }
    if (fn === 'target_saya') {
      if (!d.target) return null;
      var hr = function (n) { return new Date(kini + 7 * 3600000 + n * 86400000).toISOString().slice(0, 10); }, md = medsos(), pakai = { satuan: 'angka', arah: 'naik', kumulatif: true, standar: false };
      return { nama: 'Ustadzah Contoh', peran: md ? 'medsos' : 'hrd', mulai: hr(-9), akhir: hr(20), hari_ini: tanggal, hari_ke: 10, hari_total: 30, catatan: salin(d.target),
        kpi: [Object.assign({ id: -1, kode: md ? 'md_konten' : 'hr_observasi', nama: md ? 'Konten tayang' : 'Observasi pengajar', manual: true, target: 12, nilai: 3 + d.target.length }, pakai), Object.assign({ id: -2, kode: 'x', nama: md ? 'Calon peserta bukan dari iklan' : 'Pengajar aktif', manual: false, target: 20, nilai: 9 }, pakai)] };
    }
    if (fn === 'kpi_catat_tambah') { d.target.push({ id: -d.target.length - 1, kpi_id: a.p_kpi, tanggal: a.p_tanggal, catatan: a.p_catatan, milik: true }); return 1; }
    if (fn === 'absen_status_saya') return status();
    if (fn === 'absen_rencana_set') {
      var b = Date.parse(tanggal + 'T' + a.p_mulai + ':00+07:00');
      d.rencana = { mulai: a.p_mulai, selesai: a.p_selesai, buka_at: new Date(b).toISOString(), tutup_at: new Date(b + 300000).toISOString() };
      return status();
    }
    if (fn === 'absen_masuk') { d.absen = { tanggal: tanggal, masuk_at: new Date().toISOString(), jeda: { menit: 0, aktif: null } }; return status(); }
    if (fn === 'absen_pulang') { if (d.absen) d.absen.pulang_at = new Date().toISOString(); return status(); }
    if (fn === 'tugas_saya') return { tugas: salin(d.tugas), tambahan: [] };
    if (fn === 'tugas_set_status') { var t = satu(d.tugas, a.p_tugas); t.status = a.p_status === 'reset' ? null : a.p_status; return { status: t.status }; }
  }

  /* ---------- Langkah yang sering dipakai ---------- */
  function langkah(t, s, lain) { var o = { t: t, s: s }; Object.keys(lain || {}).forEach(function (k) { o[k] = lain[k]; }); return o; }
  function di(sel, isi) { return function () { return cari(sel, isi); }; }
  function tab(id, nama) { return langkah('Tekan tab **' + nama + '**.', di('#' + id), { sudah: function () { var b = $(id); return !!b && b.getAttribute('aria-selected') === 'true'; } }); }
  var keTugas = tab('hpTabTugas', 'Tugas'), kePelamar = tab('hpTabPelamar', 'Pelamar');
  function lihat(nama) { return langkah('Tekan **' + nama + '**.', di('#hrdLihat button', nama), { sudah: function () { var b = cari('#hrdLihat button', nama); return !!b && b.getAttribute('aria-pressed') === 'true'; } }); }
  function bukaCalon(nama) { return langkah('Tekan nama **' + nama + '** untuk membuka rinciannya.', di('#hrdBody .buka', nama), { balik: true, sudah: function () { var d = $('hrdDetail'); return !!d && d.open && $('detailJudul').textContent.indexOf(nama) === 0; } }); }
  function diDetail(isi) { return di('#detailAksi button', isi); }
  /* Panggilan terakhir ke satu fungsi. */
  function akhir(rec, fn, id) { return rec.filter(function (x) { return x.f === fn && (id == null || x.a.p_id === id); }).pop(); }
  function pindah(id, tahap, pesan) { return function (rec) { var k = rec.filter(function (x) { return x.f === 'hrd_proses_simpan' && x.a.p_id === id && x.a.p_tahap; }).pop(); return k && k.a.p_tahap === tahap ? null : pesan; }; }
  function adaPelamar() { return !medsos(); }

  /* ---------- Soal ---------- */
  var KERJA = 'A. Kerja harian', CARI = 'B. Membaca kebutuhan guru', SELEKSI = 'C. Menyeleksi pelamar';
  var SOAL = [
    { id: 'jam', bab: KERJA, judul: 'Tentukan jam kerja hari ini', cerita: 'Anda baru mulai bertugas. Tentukan jam kerja hari ini (jam yang sudah terisi boleh dipakai), lalu simpan.',
      langkah: [keTugas, langkah('Periksa jam mulai dan selesai, lalu tekan **Simpan jam kerja**. Jam mulai harus di depan jam sekarang.', di('#hpAbsen button', 'Simpan jam kerja'), { butuh: 'absen_rencana_set' })],
      periksa: function (rec) { return akhir(rec, 'absen_rencana_set') ? null : 'Jam kerja belum disimpan.'; } },
    { id: 'absen', bab: KERJA, judul: 'Absen masuk dan absen pulang', cerita: 'Jam mulai Anda sudah tiba. Absen masuk, lalu anggap pekerjaan sudah selesai dan absen pulang.',
      siapkan: function (d) { var n = Date.now(); d.rencana = { mulai: hhmm(n - 60000), selesai: hhmm(n + 3 * 3600000), buka_at: new Date(n - 60000).toISOString(), tutup_at: new Date(n + 3600000).toISOString() }; },
      langkah: [keTugas, langkah('Tombolnya sudah aktif. Tekan **Absen masuk**. (Kerja asli: batasnya hanya 5 menit sejak jam mulai.)', di('#hpAbsen button', 'Absen masuk'), { butuh: 'absen_masuk' }), langkah('Pekerjaan selesai. Tekan **Absen pulang**.', di('#hpAbsen button', 'Absen pulang'), { butuh: 'absen_pulang' })],
      periksa: function (rec) { if (!akhir(rec, 'absen_masuk')) return 'Belum absen masuk.'; return akhir(rec, 'absen_pulang') ? null : 'Belum absen pulang.'; } },
    { id: 'tugas', bab: KERJA, judul: 'Tandai tugas selesai dan terhambat', cerita: 'Tugas "Balas pelamar" sudah beres. Tugas "Cari guru akhwat" terhambat karena iklan belum jalan. Catat keduanya.',
      langkah: [keTugas,
        langkah('Tekan bulatan di kiri tugas **Balas pelamar**.', function () { return cari('.hp-tugas:not(.selesai) .hp-cek[aria-label*="Balas pelamar"]'); }, { butuh: 'tugas_set_status' }),
        langkah('Di tugas **Cari guru akhwat**, tekan **Lainnya**.', function () { var t = cari('.hp-tugas', 'Cari guru akhwat'); return t && t.querySelector('.hp-link'); }, { sudah: function () { return !!cari('.hp-tugas button', 'Terhambat'); } }),
        langkah('Tekan **Terhambat**.', di('.hp-tugas button', 'Terhambat'), { sudah: function () { return !!cari('.hp-alasan input'); } }),
        langkah('Ketik alasannya, misalnya **Iklan belum jalan**, lalu tekan **Simpan**.', di('.hp-alasan button', 'Simpan'), { butuh: 'tugas_set_status', boleh: '.hp-alasan' })],
      periksa: function (rec, d) { if (d.tugas[0].status !== 'Done') return 'Tugas "Balas pelamar" belum ditandai selesai.'; return d.tugas[1].status === 'Blocked' ? null : 'Tugas "Cari guru akhwat" seharusnya Terhambat, dengan alasan.'; } },
    { id: 'target', bab: KERJA, target: true, judul: 'Catat hasil untuk target Anda', cerita: 'Di tab Tugas ada kartu target siklus ini. Satu pekerjaan baru saja selesai. Catat, supaya angkanya bertambah.',
      siapkan: function (d) { d.target = []; },
      langkah: [keTugas, langkah('Yang merah berarti tertinggal. Di baris paling atas, tekan **Catat**.', di('#hpTarget .ar-kpi button', 'Catat'), { sudah: function () { return !!cari('#hpTarget .ar-form'); } }),
        langkah('Ketik keterangannya, misalnya **Contoh satu**, lalu tekan **Simpan**.', di('#hpTarget .ar-form button', 'Simpan'), { butuh: 'kpi_catat_tambah', boleh: '.ar-form' })],
      periksa: function (rec) { var k = akhir(rec, 'kpi_catat_tambah'); return k && String(k.a.p_catatan || '').trim() ? null : 'Hasilnya belum dicatat.'; } },
    { id: 'stok', bab: CARI, judul: 'Berapa guru yang kurang?', tampilJika: adaPelamar, cerita: 'Lihat kartu paling atas di tab Pelamar. Buka "Rincian dan tindakan", lalu salin tautan lowongan untuk disebarkan.',
      langkah: [kePelamar, langkah('Baca angkanya: **3 dari target 15**, jadi kurang 12 dan iklan harus jalan. Tekan **Rincian dan tindakan**.', di('#hrdStok summary'), { sudah: function () { return !!cari('#hrdStok details[open]'); } }), langkah('Tekan **Salin tautan lowongan**.', di('#hrdStok button', 'Salin tautan'))],
      periksa: function () { return cari('#hrdStok details[open]') ? null : 'Rinciannya belum dibuka.'; } },
    { id: 'guru', bab: CARI, judul: 'Lihat guru akhwat yang siap', tampilJika: adaPelamar, cerita: 'Ada murid akhwat baru. Cari tahu siapa guru akhwat yang siap, lalu buka rincian Ustadzah Nur.',
      langkah: [kePelamar, langkah('Tekan kotak **Akhwat siap**.', di('#hrdStok .stok-buka', 'Akhwat siap'), { sudah: function () { var s = $('hrdGuru'); return !!s && !s.hidden; } }),
        langkah('Tekan nama **Ustadzah Nur**.', di('#guruBody .buka', 'Nur'), { balik: false, sudah: function () { var x = $('guruDetail'); return !!x && x.open && $('guruJudul').textContent.indexOf('Nur') >= 0; } })],
      periksa: function (rec) { return akhir(rec.filter(function (x) { return x.a.p_email === 'nur@contoh.invalid'; }), 'hrd_guru_detail') ? null : 'Rincian Ustadzah Nur belum dibuka.'; } },
    { id: 'guru-off', bab: CARI, judul: 'Nonaktifkan guru yang batal ikut', tampilJika: adaPelamar, cerita: 'Ustadzah Sari memberi kabar tidak jadi ikut. Nonaktifkan dengan alasan yang benar.',
      langkah: [kePelamar, langkah('Tekan **Lihat semua guru**.', di('#hrdStok .stok-semua'), { sudah: function () { var s = $('hrdGuru'); return !!s && !s.hidden; } }),
        langkah('Tekan nama **Ustadzah Sari**.', di('#guruBody .buka', 'Sari'), { balik: true, sudah: function () { var x = $('guruDetail'); return !!x && x.open && $('guruJudul').textContent.indexOf('Sari') >= 0; } }),
        langkah('Gulir ke bawah, tekan **Nonaktifkan pengajar**.', di('#guruIsi .guru-off'), { sudah: function () { return !!cari('#guruIsi .form-alasan'); } }),
        langkah('Alasan "Tidak jadi ikut" sudah terpilih. Tekan **Ya, nonaktifkan**, lalu **OK**.', di('#guruIsi button', 'Ya, nonaktifkan'), { butuh: 'hrd_guru_aktif', boleh: '.form-alasan' })],
      periksa: function (rec) { var k = akhir(rec, 'hrd_guru_aktif'); if (!k || k.a.p_aktif || k.a.p_email !== 'sari@contoh.invalid') return 'Ustadzah Sari belum dinonaktifkan.'; return String(k.a.p_alasan).indexOf('Tidak jadi ikut') === 0 ? null : 'Alasannya seharusnya "Tidak jadi ikut".'; } },
    { id: 'wa', bab: SELEKSI, judul: 'Hubungi pelamar yang sudah lama menunggu', tampilJika: adaPelamar, cerita: 'Ahmad sudah 10 hari menunggu di tahap seleksi, batasnya 3 hari. Hubungi lewat WhatsApp dari panel.',
      langkah: [kePelamar, lihat('Perlu tindakan'), langkah('Tekan tombol **WA** di sebelah Ahmad. Pesannya sudah disiapkan. (Di latihan WhatsApp tidak dibuka.)', function () { var li = cari('#hrdBody li', 'Ahmad'); return li && li.querySelector('.wa-bulat'); })],
      periksa: function (rec) { var k = akhir(rec, 'wa'); return k && k.a.href.indexOf('628120000001') >= 0 ? null : 'Belum menekan WhatsApp milik Ahmad.'; } },
    { id: 'lolos', bab: SELEKSI, judul: 'Loloskan ke tahap berikutnya', tampilJika: adaPelamar, cerita: 'Berkas dan rekaman Ahmad sudah Anda periksa: bacaannya memenuhi. Pindahkan Ahmad ke tahap Persetujuan SOP.',
      langkah: [kePelamar, lihat('Perlu tindakan'), bukaCalon('Ahmad'), langkah('Tekan **Lanjut ke: Persetujuan SOP**, lalu **OK** pada pertanyaan yang muncul.', diDetail('Lanjut ke'), { butuh: 'hrd_proses_simpan' })],
      periksa: pindah(1, 'sop', 'Ahmad belum dipindahkan ke Persetujuan SOP.') },
    { id: 'form2', bab: SELEKSI, judul: 'Minta Formulir Tahap 2', tampilJika: adaPelamar, cerita: 'Citra baru mendaftar dan datanya menjanjikan, tetapi belum mengisi Formulir Tahap 2. Minta ia mengisinya.',
      langkah: [kePelamar, lihat('Proses'), bukaCalon('Citra'), langkah('Tekan **Minta isi Formulir Tahap 2**, lalu **OK**.', diDetail('Formulir Tahap 2'), { butuh: 'hrd_ubah_status' })],
      periksa: function (rec) { var k = akhir(rec, 'hrd_ubah_status', 3); return k && k.a.p_status === 'tahap2' ? null : 'Citra belum diminta mengisi Formulir Tahap 2.'; } },
    { id: 'tolak', bab: SELEKSI, judul: 'Tidak meloloskan, dengan alasan', tampilJika: adaPelamar, cerita: 'Budi menulis tidak bisa mengajar malam, padahal itu syarat. Tandai tidak lolos dengan alasan yang tepat.',
      langkah: [kePelamar, lihat('Perlu tindakan'), bukaCalon('Budi'),
        langkah('Tekan **Tidak lolos**.', diDetail('Tidak lolos'), { sudah: function () { return !!cari('#detailAksi .form-alasan'); } }),
        langkah('Pilih alasan **Tidak bisa mengajar malam**.', di('#detailAksi .form-alasan select'), { mau: 'Tidak bisa mengajar malam' }),
        langkah('Tekan **Simpan: Tidak lolos**, lalu **OK**.', diDetail('Simpan: Tidak lolos'), { butuh: 'hrd_proses_simpan' })],
      periksa: function (rec) { var k = akhir(rec, 'hrd_proses_simpan', 2); if (!k || k.a.p_tahap !== 'tidak_lolos') return 'Budi belum ditandai Tidak lolos.'; return String(k.a.p_alasan).indexOf('malam') >= 0 ? null : 'Alasannya seharusnya "Tidak bisa mengajar malam".'; } },
    { id: 'nilai', bab: SELEKSI, judul: 'Beri nilai dan catatan', tampilJika: adaPelamar, cerita: 'Fajar sedang trial. Beri nilai Makhraj 4, tulis catatan singkat tentang trialnya, lalu simpan.',
      langkah: [kePelamar, lihat('Proses'), bukaCalon('Fajar'),
        langkah('Di baris **Makhraj**, tekan **4**.', function () { var r = cari('#detailAksi .nilai', 'Makhraj'); return r && r.querySelectorAll('button')[3]; }),
        langkah('Ketik catatan, misalnya **Trial lancar**, lalu berhenti sebentar.', di('#detailAksi textarea'), { sudah: function () { var t = cari('#detailAksi textarea'); return !!t && t.value.trim().length >= 5 && Date.now() - diketik > 1500; } }),
        langkah('Tekan **Simpan penilaian dan catatan**.', diDetail('Simpan penilaian'), { butuh: 'hrd_proses_simpan' })],
      periksa: function (rec, d) { var p = d.proses.filter(function (q) { return q.lamaran_id === 6; })[0]; if (!p || !p.nilai || p.nilai.makhraj !== 4) return 'Nilai Makhraj 4 belum tersimpan.'; return String(p.catatan || '').trim().length >= 5 ? null : 'Catatannya belum tersimpan.'; } },
    { id: 'evaluasi', bab: SELEKSI, judul: 'Trial selesai: lanjut ke mana?', tampilJika: adaPelamar, cerita: 'Masa trial Fajar sudah selesai satu pekan. Keputusan lulus belum dibuat. Pindahkan Fajar ke tahap yang benar.',
      langkah: [kePelamar, lihat('Proses'), bukaCalon('Fajar'), langkah('Belum boleh langsung lulus. Tekan **Lanjut ke: Evaluasi trial**, lalu **OK**.', diDetail('Lanjut ke'), { butuh: 'hrd_proses_simpan' })],
      periksa: pindah(6, 'evaluasi', 'Fajar seharusnya ada di tahap Evaluasi trial.') },
    { id: 'daftar-guru', bab: SELEKSI, judul: 'Sudah lulus dan sudah didaftarkan', tampilJika: adaPelamar, cerita: 'Dewi sudah lulus, dan hari ini sudah Anda daftarkan sebagai guru lewat link guru. Catat, supaya Dewi tidak terhitung dua kali.',
      langkah: [kePelamar, lihat('Lulus'), bukaCalon('Dewi'), langkah('Tekan **Sudah masuk daftar guru**, lalu **OK**.', diDetail('Sudah masuk daftar guru'), { butuh: 'hrd_proses_simpan' })],
      periksa: pindah(4, 'guru', 'Dewi belum ditandai sudah masuk daftar guru.') },
    { id: 'koor', bab: SELEKSI, judul: 'Ubah status pelamar koordinator', tampilJika: adaPelamar, cerita: 'Lowongan koordinator sudah terisi. Ubah status Euis menjadi "Belum lolos".',
      langkah: [kePelamar, lihat('Perlu tindakan'), bukaCalon('Euis'), langkah('Di **Status**, pilih **Belum lolos**, lalu tekan **OK**.', di('#detailAksi select'), { mau: 'tidak_lolos' })],
      periksa: function (rec) { var k = akhir(rec, 'hrd_ubah_status', 5); return k && k.a.p_status === 'tidak_lolos' ? null : 'Status Euis belum "Belum lolos".'; } }
  ];

  L.pasang({
    kunci: 'hrd', nama: 'panel Anda', soal: SOAL, dunia: dunia, jawab: jawab, tempatTombol: '#hpKepala .hp-kanan',
    siap: function () { var h = $('hpHariIni'), i = $('hrdIsi'); return !!((h && !h.hidden) || (i && !i.hidden)); },
    sebelumMulai: function () { try { sessionStorage.setItem('mto_lat_peran', medsos() ? 'medsos' : 'hrd'); } catch (e) { /* abaikan */ } },
    /* Dibuka sendiri sekali untuk staf HRD; Owner tidak dibukakan otomatis. */
    bukaSekali: function () { try { return JSON.parse(localStorage.getItem('sb-bvltmjurkgnzmwtgdaic-auth-token')).user.email !== 'abdulaziez.nashir@gmail.com'; } catch (e) { return false; } }
  });
})();
