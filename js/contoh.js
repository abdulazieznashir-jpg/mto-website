/* Contoh soal terpandu untuk guru: berjalan di halaman ASLI dengan MURID CONTOH (bukan murid sungguhan).
 * Alur: soal -> tombol yang harus ditekan disorot satu per satu -> "contoh lain" (sampai 10) atau "coba sendiri".
 * Data contoh disuapkan ke js/mode-trial.js lewat data(); selama latihan tidak ada yang terkirim ke database.
 * Menambah soal: tambah baris di SOAL. Dimuat setelah mode-trial.js dan sebelum halaman mengambil data. */
(function () {
  'use strict';
  var HARI = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  var MENIT = { silver: 10, gold: 20, platinum: 30 }, KJ = [1, 2, 3, 4, 5], AP = [6, 7];
  var CEPAT = ['Subuh', 'Pagi', 'Siang', 'Sore', 'Malam'];
  var KH = { H: 'Hadir', I: 'Izin', S: 'Sakit', A: 'Alpa', G: 'Guru izin' };
  var LABEL = { target: 'Target periode ini', level_awal: 'Level awal', catatan: 'Catatan guru', predikat: 'Predikat' };
  var ASPEK = [['n_kelancaran', 'Kelancaran'], ['n_makhraj', 'Makhraj'], ['n_tajwid', 'Tajwid'], ['n_adab', 'Adab & fokus']];
  var FULAN = 'Ustadz Fulan', FULANAH = 'Ustadzah Fulanah';

  /* hari = daftar hari; jam = satu jam untuk semua hari, atau {hari: jam} bila berbeda. */
  var SOAL = {
    waktu: [
      { g: FULAN, m: 'Hasan', k: 'gold', hari: KJ, jam: '19:00' },
      { g: FULANAH, m: 'Aisyah', k: 'silver', hari: AP, jam: '08:00' },
      { g: FULAN, m: 'Umar', k: 'platinum', hari: KJ, jam: '05:00' },
      { g: FULANAH, m: 'Khadijah', k: 'gold', hari: KJ, jam: '20:30' },
      { g: FULAN, m: 'Zaid', k: 'silver', hari: [1, 3, 5], jam: '16:00' },
      { g: FULANAH, m: 'Maryam', k: 'platinum', hari: AP, jam: '09:15' },
      { g: FULAN, m: 'Bilal', k: 'gold', hari: [2, 4], jam: '18:45' },
      { g: FULANAH, m: 'Fatimah', k: 'silver', hari: KJ, jam: '13:10' },
      { g: FULAN, m: 'Ali', k: 'platinum', hari: [1, 6], jam: { 1: '19:00', 6: '08:00' } },
      { g: FULANAH, m: 'Hafshah', k: 'gold', hari: [2, 4], jam: { 2: '17:00', 4: '20:00' } }
    ],
    ubah: [
      { g: FULAN, m: 'Hasan', k: 'gold', dari: KJ, jamDari: '16:00', hari: KJ, jam: '19:00' },
      { g: FULANAH, m: 'Aisyah', k: 'silver', dari: KJ, jamDari: '19:00', hari: KJ, jam: '20:30' },
      { g: FULAN, m: 'Umar', k: 'platinum', dari: [6], jamDari: '08:00', hari: [7], jam: '08:00' },
      { g: FULANAH, m: 'Khadijah', k: 'gold', dari: [1, 3], jamDari: '17:00', hari: [2, 4], jam: '17:00' },
      { g: FULAN, m: 'Zaid', k: 'silver', dari: [1, 3], jamDari: '16:00', hari: [1, 3, 5], jam: '16:00' },
      { g: FULANAH, m: 'Maryam', k: 'gold', dari: KJ, jamDari: '20:00', hari: KJ, jam: '20:15' },
      { g: FULAN, m: 'Bilal', k: 'platinum', dari: KJ, jamDari: '19:00', hari: AP, jam: '09:00' },
      { g: FULANAH, m: 'Fatimah', k: 'silver', dari: AP, jamDari: '08:00', hari: [6], jam: '08:00' },
      { g: FULAN, m: 'Ali', k: 'platinum', dari: KJ, jamDari: '05:00', hari: KJ, jam: '05:30' },
      { g: FULANAH, m: 'Hafshah', k: 'gold', dari: [2, 4], jamDari: '18:00', hari: [2, 4, 6], jam: '19:00' }
    ],
    /* cepat = nomor tombol "Tambah cepat"; tanpa itu memakai "Tambah jam lain". hari[0] = hari yang dibuka, sisanya disalin. */
    jam: [
      { g: FULAN, hari: [1], a: '19:00', b: '21:00', cepat: 4 },
      { g: FULANAH, hari: [2], a: '16:00', b: '18:00', cepat: 3 },
      { g: FULAN, hari: [3], a: '05:00', b: '06:00', cepat: 0 },
      { g: FULANAH, hari: [4], a: '19:00', b: '21:30' },
      { g: FULAN, hari: [5], a: '13:00', b: '15:00', cepat: 2 },
      { g: FULANAH, hari: [6], a: '08:00', b: '10:00', cepat: 1 },
      { g: FULAN, hari: [1], a: '20:00', b: '22:00' },
      { g: FULANAH, hari: [2], a: '09:00', b: '11:30' },
      { g: FULAN, hari: [1, 2, 3], a: '19:00', b: '21:00', cepat: 4 },
      { g: FULANAH, hari: [7, 6], a: '07:00', b: '09:00' }
    ],
    lapor: [
      { g: FULAN, m: 'Hasan', k: 'gold', p: 'Ziyadah', kh: 'H', surat: 'An-Naba', dari: '1', sampai: '10', n: [5, 4, 4, 5] },
      { g: FULANAH, m: 'Aisyah', k: 'silver', p: "Muroja'ah", kh: 'H', surat: 'An-Naziat', dari: '1', sampai: '20', n: [4, 4, 3, 5] },
      { g: FULAN, m: 'Umar', k: 'platinum', p: 'Tahsin', kh: 'H', surat: 'Al-Muthaffifin', dari: '1', sampai: '6', n: [3, 3, 3, 4] },
      { g: FULANAH, m: 'Khadijah', k: 'gold', p: 'Ziyadah', kh: 'I', cat: 'Acara keluarga' },
      { g: FULAN, m: 'Zaid', k: 'silver', p: 'Ziyadah', kh: 'S', cat: 'Demam' },
      { g: FULANAH, m: 'Maryam', k: 'platinum', p: 'Ziyadah', kh: 'H', surat: 'Abasa', dari: '11', sampai: '20', n: [5, 5, 4, 5] },
      { g: FULAN, m: 'Bilal', k: 'gold', p: 'Tahsin', kh: 'A', cat: 'Tidak ada kabar' },
      { g: FULANAH, m: 'Fatimah', k: 'silver', p: 'Ziyadah', kh: 'G', cat: 'Ustadzah sakit' },
      { g: FULAN, m: 'Ali', k: 'platinum', p: 'Ziyadah', kh: 'H', surat: 'Al-Mulk', dari: '1', sampai: '5', n: [4, 4, 4, 4], pr: 'Al-Mulk ayat 6' },
      { g: FULANAH, m: 'Hafshah', k: 'gold', p: "Muroja'ah", kh: 'H', surat: 'Ar-Rahman', dari: '1', sampai: '13', n: [5, 4, 5, 5], pr: 'Lancarkan ayat 1' }
    ],
    catatan: [
      { g: FULAN, m: 'Hasan', k: 'gold', isi: { target: 'Selesai juz 30' } },
      { g: FULANAH, m: 'Aisyah', k: 'silver', isi: { level_awal: 'Iqro 4' } },
      { g: FULAN, m: 'Umar', k: 'platinum', isi: { catatan: 'Perlu latihan makhraj' } },
      { g: FULANAH, m: 'Khadijah', k: 'gold', isi: { target: 'Hafal Al-Mulk' } },
      { g: FULAN, m: 'Zaid', k: 'silver', isi: { predikat: 'Jayyid' } },
      { g: FULANAH, m: 'Maryam', k: 'platinum', isi: { level_awal: 'Juz 30', target: 'Juz 29' } },
      { g: FULAN, m: 'Bilal', k: 'gold', isi: { catatan: 'Lebih fokus pagi hari' } },
      { g: FULANAH, m: 'Fatimah', k: 'silver', isi: { target: 'Lancar Iqro 6', catatan: 'Sering salah panjang pendek' } },
      { g: FULAN, m: 'Ali', k: 'platinum', isi: { predikat: 'Mumtaz', catatan: 'Hafalan lancar' } },
      { g: FULANAH, m: 'Hafshah', k: 'gold', isi: { level_awal: 'Juz 1', target: 'Juz 2', catatan: 'Ulangi juz 1' } }
    ],
    /* murid = daftar murid hari itu; kh: null = tidak ada jadwal, dikosongkan. cap/nil hanya untuk yang hadir. */
    absen: [
      { g: FULAN, murid: [{ m: 'Hasan', kh: 'H' }, { m: 'Umar', kh: 'H' }, { m: 'Zaid', kh: 'H' }] },
      { g: FULANAH, murid: [{ m: 'Aisyah', kh: 'H' }, { m: 'Maryam', kh: 'I' }, { m: 'Fatimah', kh: 'H' }] },
      { g: FULAN, murid: [{ m: 'Bilal', kh: 'S' }, { m: 'Ali', kh: 'H' }, { m: 'Hasan', kh: 'H' }] },
      { g: FULANAH, murid: [{ m: 'Khadijah', kh: 'H' }, { m: 'Hafshah', kh: 'H' }, { m: 'Aisyah', kh: 'A' }] },
      { g: FULAN, murid: [{ m: 'Umar', kh: 'H', cap: 'Al-Mulk ayat 1-5' }, { m: 'Zaid', kh: 'H' }, { m: 'Ali', kh: 'H' }] },
      { g: FULANAH, murid: [{ m: 'Maryam', kh: 'H', nil: '90' }, { m: 'Fatimah', kh: 'H' }, { m: 'Hafshah', kh: 'I' }] },
      { g: FULAN, murid: [{ m: 'Hasan', kh: 'H' }, { m: 'Bilal', kh: null }, { m: 'Umar', kh: 'H' }] },
      { g: FULANAH, murid: [{ m: 'Aisyah', kh: 'G' }, { m: 'Maryam', kh: 'G' }, { m: 'Khadijah', kh: 'G' }] },
      { g: FULAN, murid: [{ m: 'Ali', kh: 'A' }, { m: 'Zaid', kh: 'S' }, { m: 'Bilal', kh: 'H', cap: 'Juz 30 An-Naba', nil: '85' }] },
      { g: FULANAH, murid: [{ m: 'Fatimah', kh: 'H', cap: 'Iqro 5 halaman 3' }, { m: 'Hafshah', kh: null }, { m: 'Aisyah', kh: 'S' }] }
    ],
    /* Murid yang punya utang pertemuan (guru izin), lalu diganti. */
    pengganti: [
      { g: FULAN, m: 'Hasan', k: 'gold', p: 'Ziyadah', kh: 'H', ganti: true, surat: 'An-Naba', dari: '11', sampai: '20', n: [4, 4, 4, 5] },
      { g: FULANAH, m: 'Aisyah', k: 'silver', p: "Muroja'ah", kh: 'H', ganti: true, surat: 'Abasa', dari: '1', sampai: '10', n: [5, 4, 4, 5] },
      { g: FULAN, m: 'Umar', k: 'platinum', p: 'Tahsin', kh: 'H', ganti: true, surat: 'Al-Mulk', dari: '1', sampai: '5', n: [3, 3, 4, 4] },
      { g: FULANAH, m: 'Khadijah', k: 'gold', p: 'Ziyadah', kh: 'H', ganti: true, surat: 'Ar-Rahman', dari: '14', sampai: '25', n: [5, 5, 4, 5] },
      { g: FULAN, m: 'Zaid', k: 'silver', p: 'Ziyadah', kh: 'H', ganti: true, surat: 'An-Naziat', dari: '1', sampai: '14', n: [4, 3, 3, 4] },
      { g: FULANAH, m: 'Maryam', k: 'platinum', p: 'Ziyadah', kh: 'H', ganti: true, surat: 'Al-Muthaffifin', dari: '7', sampai: '17', n: [4, 4, 5, 5] },
      { g: FULAN, m: 'Bilal', k: 'gold', p: 'Tahsin', kh: 'H', ganti: true, surat: 'An-Naba', dari: '1', sampai: '5', n: [3, 4, 3, 5] },
      { g: FULANAH, m: 'Fatimah', k: 'silver', p: 'Ziyadah', kh: 'H', ganti: true, surat: 'Abasa', dari: '17', sampai: '32', n: [5, 4, 5, 4] },
      { g: FULAN, m: 'Ali', k: 'platinum', p: 'Ziyadah', kh: 'H', ganti: true, surat: 'Al-Mulk', dari: '6', sampai: '12', n: [4, 5, 4, 4], pr: 'Al-Mulk ayat 13' },
      { g: FULANAH, m: 'Hafshah', k: 'gold', p: "Muroja'ah", kh: 'H', ganti: true, surat: 'Ar-Rahman', dari: '26', sampai: '45', n: [4, 4, 4, 5], pr: 'Ulangi ayat 26' }
    ],
    /* kat = koreksi ke Finance (kartu periode); bagian = lapor data keliru ke Pembina (kartu murid). kata = yang harus disebut di penjelasan. */
    mukafaah: [
      { g: FULAN, m: 'Fatimah', k: 'silver', kat: 'murid_kurang', selisih: '70000', nl: 'Fatimah Azzahra', kata: 'Fatimah Azzahra', cerita: 'Di periode P76, Ananda Fatimah Azzahra (contoh) belum tercantum. Seharusnya Anda menerima Rp70.000 lagi.' },
      { g: FULANAH, m: 'Hasan', k: 'gold', kat: 'tarif_salah', selisih: '20000', alasan: 'Hasan peserta baru', kata: 'Hasan', cerita: 'Ananda Hasan (contoh) peserta baru, tetapi di P76 dihitung tarif peserta lanjut. Selisihnya Rp20.000.' },
      { g: FULAN, m: 'Umar', k: 'platinum', kat: 'belum_masuk', alasan: 'Transfer P76 belum masuk', kata: 'belum masuk', belumBayar: true, cerita: 'Periode P76 sudah selesai, tetapi transfernya belum masuk ke rekening Anda. Nominal tidak perlu diisi.' },
      { g: FULANAH, m: 'Aisyah', k: 'silver', kat: 'bonus', selisih: '50000', alasan: 'Bonus rapat belum masuk', kata: 'rapat', cerita: 'Anda hadir rapat pengajar, tetapi bonus Rp50.000 belum ikut ditransfer di P76.' },
      { g: FULAN, m: 'Zaid', k: 'silver', kat: 'pertemuan', alasan: 'Pertemuan Zaid sudah lengkap', kata: 'Zaid', cerita: 'Pertemuan Ananda Zaid (contoh) sudah lengkap, tetapi P76 dihitung prorata. Anda belum tahu selisihnya, jadi nominal dikosongkan.' },
      { g: FULANAH, m: 'Maryam', k: 'platinum', kat: 'murid_kurang', selisih: '200000', nl: 'Maryam Nur Aini', kata: 'Maryam Nur Aini', cerita: 'Di periode P76, Ananda Maryam Nur Aini (contoh) belum tercantum. Seharusnya Anda menerima Rp200.000 lagi.' },
      { g: FULAN, m: 'Bilal', k: 'gold', kat: 'lainnya', alasan: 'Potongan tidak dijelaskan', kata: 'potongan', cerita: 'Ada potongan di transfer P76 yang tidak dijelaskan. Tanyakan ke Finance.' },
      { g: FULANAH, m: 'Khadijah', k: 'gold', bagian: 'Kelas', alasan: 'Kelasnya Platinum', kata: 'Platinum', cerita: 'Di kartu murid, Ananda Khadijah (contoh) tertulis Gold. Sebenarnya kelasnya Platinum. Laporkan.' },
      { g: FULAN, m: 'Ali', k: 'platinum', bagian: 'Jadwal', alasan: 'Jadwalnya weekend', kata: 'weekend', cerita: 'Ananda Ali (contoh) belajar akhir pekan, tetapi tercatat Weekday. Laporkan.' },
      { g: FULANAH, m: 'Hafshah', k: 'gold', bagian: 'Jenis peserta', alasan: 'Hafshah peserta baru', kata: 'baru', cerita: 'Ananda Hafshah (contoh) peserta baru, tetapi tercatat peserta lanjut. Laporkan.' }
    ]
  };
  /* nl = nama lengkap di sertifikat; pr = predikat ujian juz. */
  SOAL.sertifikat = [
    { g: FULAN, m: 'Hasan', nl: 'Hasan Abdurrahman', k: 'gold', juz: 30, pr: 'Mumtaz' },
    { g: FULANAH, m: 'Aisyah', nl: 'Aisyah Nur Rahmah', k: 'silver', juz: 30, pr: 'Jayyid' },
    { g: FULAN, m: 'Umar', nl: 'Umar Faruq', k: 'platinum', juz: 29, pr: 'Jayyid Jiddan' },
    { g: FULANAH, m: 'Khadijah', nl: 'Khadijah Zahra', k: 'gold', juz: 28, pr: 'Mumtaz' },
    { g: FULAN, m: 'Zaid', nl: 'Zaid Ramadhan', k: 'silver', juz: 1, pr: 'Jayyid' },
    { g: FULANAH, m: 'Maryam', nl: 'Maryam Azzahra', k: 'platinum', juz: 2, pr: 'Jayyid Jiddan' },
    { g: FULAN, m: 'Bilal', nl: 'Bilal Hidayat', k: 'gold', juz: 29, pr: 'Mumtaz' },
    { g: FULANAH, m: 'Fatimah', nl: 'Fatimah Salsabila', k: 'silver', juz: 30, pr: 'Jayyid Jiddan' },
    { g: FULAN, m: 'Ali', nl: 'Ali Akbar Maulana', k: 'platinum', juz: 3, pr: 'Jayyid' },
    { g: FULANAH, m: 'Hafshah', nl: 'Hafshah Amalia', k: 'gold', juz: 27, pr: 'Mumtaz' }
  ];
  /* xp = XP sesi yang ditanyakan. 20: tepat waktu dan lengkap; 15: salah satunya; 10: terlambat dan capaian kosong. */
  SOAL.peringkat = [['Hasan', 20], ['Aisyah', 15], ['Umar', 10], ['Khadijah', 20], ['Zaid', 15], ['Maryam', 20], ['Bilal', 10], ['Fatimah', 15], ['Ali', 20], ['Hafshah', 10]].map(function (v, i) {
    return { g: i % 2 ? FULANAH : FULAN, m: v[0], k: ['gold', 'silver', 'platinum'][i % 3], xp: v[1] };
  });
  /* Jadwal murid sudah cocok; jam kosongnya belum tercatat: diisi dulu, lalu dikonfirmasi. [murid, kelas, hari, tombol cepat] */
  SOAL.konfirmasi = [['Hasan', 'gold', 6, 1], ['Aisyah', 'silver', 5, 4], ['Umar', 'platinum', 2, 3], ['Khadijah', 'gold', 7, 1], ['Zaid', 'silver', 4, 0], ['Maryam', 'platinum', 1, 4], ['Bilal', 'gold', 6, 3], ['Fatimah', 'silver', 3, 2], ['Ali', 'platinum', 5, 0], ['Hafshah', 'gold', 7, 4]].map(function (v, i) {
    return { g: i % 2 ? FULANAH : FULAN, m: v[0], k: v[1], hari: [v[2]], cepat: v[3], a: ['05:00', '08:00', '13:00', '16:00', '19:00'][v[3]], b: ['06:00', '10:00', '15:00', '18:00', '21:00'][v[3]] };
  });
  var KATEGORI = { murid_kurang: 'Ada murid yang belum masuk hitungan', tarif_salah: 'Tarif atau jenis peserta keliru', pertemuan: 'Jumlah pertemuan / prorata', bonus: 'Bonus belum masuk', belum_masuk: 'Transfer belum masuk ke rekening', lainnya: 'Lainnya' };
  /* Pertanyaan soal laporan bug: tahu (jawab) atau tidak tahu (teruskan). ke: 'lama' = admin peserta lama, 'baru' = admin pendaftaran peserta baru. */
  SOAL.tanyabug = [
    ['Hasan', 'Apakah Hasan masih belajar di periode sekarang?', 'Masih, sejak Senin'], ['Aisyah', 'Apakah Aisyah sudah memperpanjang paketnya?', null, 'lama'],
    ['Umar', 'Jam belajar Umar yang benar jam berapa?', 'Jam 05.00'], ['Khadijah', 'Khadijah baru mendaftar. Paket apa yang dipilih saat mendaftar?', null, 'baru'],
    ['Zaid', 'Tombol apa yang ditekan sebelum muncul tulisan gagal?', 'Simpan jurnal'], ['Maryam', 'Kapan Maryam terakhir membayar daftar ulang?', null, 'lama'],
    ['Bilal', 'Berapa kali Bilal hadir minggu ini?', 'Dua kali'], ['Fatimah', 'Fatimah pendaftar baru. Apakah bukti transfernya sudah diterima?', null, 'baru'],
    ['Ali', 'Apakah Ali pindah ke hari Sabtu?', 'Ya, mulai pekan depan'], ['Hafshah', 'Siapa yang mengganti paket Hafshah bulan lalu?', null, 'lama']
  ].map(function (v, i) { return { g: i % 2 ? FULANAH : FULAN, m: v[0], k: 'silver', tanya: v[1], jawab: v[2], ke: v[3] }; });
  /* Dua periode yang sudah dibayar; yang diminta hanya satu. */
  SOAL.invoice = [['Hasan', 'P76', 7], ['Aisyah', 'P75', 9], ['Umar', 'P76', 10], ['Khadijah', 'P75', 8], ['Zaid', 'P76', 6], ['Maryam', 'P75', 12], ['Bilal', 'P76', 9], ['Fatimah', 'P75', 7], ['Ali', 'P76', 11], ['Hafshah', 'P75', 10]].map(function (v, i) {
    return { g: i % 2 ? FULANAH : FULAN, m: v[0], k: ['gold', 'silver', 'platinum'][i % 3], periode: v[1], tarif: v[2] * 10000 };
  });
  var PETUGAS = { lama: 'Admin peserta lama', baru: 'Admin peserta baru' };
  var MISI = [
    { id: 'konfirmasi', judul: 'Konfirmasi jadwal bulanan', ket: 'Mencocokkan jam murid dan jam kosong, sekali sebulan, 100 XP.', aksi: ['guru_set_jam_kosong', 'guru_konfirmasi_jadwal'], siap: function () { return T().daftar().some(function (r) { return r.f === 'guru_konfirmasi_jadwal'; }); } },
    { id: 'peringkat', judul: 'Baca XP dan peringkat', ket: 'Melihat posisi Anda dan dari mana XP Anda berasal.', aksi: 'guru_xp_jawab' },
    { id: 'sertifikat', judul: 'Cetak sertifikat juz', ket: 'Murid lulus ujian 1 juz: buat sertifikatnya sampai terunduh. Di data asli, pertama kali Anda juga diminta tanda tangan (cukup sekali).', aksi: 'guru_sertifikat_buat', siap: function () { return !!(window.MTO_SERTIFIKAT && window.MTO_SERTIFIKAT.diunduh); } },
    { id: 'waktu', judul: 'Isi jam belajar murid', ket: 'Untuk murid yang belum punya jam.', aksi: 'guru_atur_jadwal' },
    { id: 'ubah', judul: 'Ganti jam belajar murid', ket: 'Untuk murid yang pindah hari atau jam.', aksi: 'guru_atur_jadwal' },
    { id: 'lapor', judul: 'Lapor sesi', ket: 'Mencatat kehadiran dan setoran setelah mengajar.', aksi: 'guru_sesi_lengkap' },
    { id: 'jam', judul: 'Isi jam kosong', ket: 'Memberi tahu kapan Anda siap menerima murid baru.', aksi: 'guru_set_jam_kosong' },
    { id: 'catatan', judul: 'Isi catatan murid', ket: 'Target, level awal, predikat, dan catatan guru.', aksi: 'guru_kelas_ubah' },
    { id: 'absen', judul: 'Absen semua murid', ket: 'Mencatat kehadiran beberapa murid sekaligus.', aksi: 'guru_absen_massal' },
    { id: 'pengganti', judul: 'Sesi pengganti', ket: 'Mengganti pertemuan yang tadinya Guru izin.', aksi: 'guru_sesi_lengkap' },
    { id: 'mukafaah', judul: 'Mukafaah: laporkan yang keliru', ket: 'Ajukan koreksi ke Finance dan perbaikan data ke Pembina.', aksi: ['guru_koreksi_ajukan', 'guru_lapor_fee'] },
    { id: 'invoice', judul: 'Unduh invoice mukafaah', ket: 'Membuka invoice satu periode dan menyimpannya sebagai PDF.', aksi: 'guru_invoice_cetak' },
    { id: 'tanyabug', judul: 'Jawab pertanyaan soal bug', ket: 'Menjawab bila tahu, meneruskan ke admin bila tidak tahu.', aksi: ['lapor_bug_jawab', 'lapor_bug_tidak_tahu'] }
  ];
  function misi(id) { return MISI.filter(function (x) { return x.id === id; })[0]; }

  /* ---------- Bantu ---------- */
  function T() { return window.MTO_TRIAL; }
  function baca() { try { return JSON.parse(sessionStorage.getItem('mto_contoh')) || null; } catch (e) { return null; } }
  function tulis(v) { try { if (v) sessionStorage.setItem('mto_contoh', JSON.stringify(v)); else sessionStorage.removeItem('mto_contoh'); } catch (e) { /* abaikan */ } }
  function soal(s) { return s && SOAL[s.m] && SOAL[s.m][s.n]; }
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function tombol(cls, teks, klik) { var b = el('button', cls, teks); b.type = 'button'; b.addEventListener('click', klik); return b; }
  /* "Pilih **19**" -> 19 dicetak tebal. */
  function tebal(wadah, teks) { wadah.textContent = ''; String(teks).split('**').forEach(function (t, i) { wadah.appendChild(i % 2 ? el('b', '', t) : document.createTextNode(t)); }); }
  function titik(j) { return j.replace(':', '.'); }
  function tambahMenit(j, n) { var p = j.split(':'), t = +p[0] * 60 + +p[1] + n; return ('0' + Math.floor(t / 60)).slice(-2) + '.' + ('0' + t % 60).slice(-2); }
  function sama(a, b) { return a.join() === b.join(); }
  function namaHari(h) { return sama(h, KJ) ? 'Senin sampai Jumat' : h.map(function (x) { return HARI[x]; }).join(' dan ').replace(/ dan (?=.* dan )/g, ', '); }
  function jamDi(x, h) { return typeof x.jam === 'string' ? x.jam : x.jam[h]; }
  function rentang(x, h) { return titik(jamDi(x, h)) + ' sampai ' + tambahMenit(jamDi(x, h), MENIT[x.k]); }
  function waktuTeks(x) { return typeof x.jam === 'string' ? namaHari(x.hari) + ', jam ' + rentang(x) : x.hari.map(function (h) { return HARI[h] + ' jam ' + rentang(x, h); }).join(', '); }
  function murid(x) { return x.m + ' (contoh)'; }
  function polos(t) { return String(t == null ? '' : t).toLowerCase().replace(/[^a-z0-9]+/g, ''); }
  function terlihat(e) { if (!e || !e.isConnected) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }

  /* ---------- Cerita dan daftar isian ---------- */
  function cerita(id, x) {
    if (id === 'absen') return x.g + ' baru selesai mengajar hari ini. ' + x.murid.map(function (v) { return v.m + (v.kh ? ': ' + KH[v.kh] + (v.cap ? ', capaian ' + v.cap : '') + (v.nil ? ', nilai ' + v.nil : '') : ': tidak ada jadwal hari ini, jangan diisi'); }).join('. ') + '. Absen mereka sekaligus.';
    if (id === 'pengganti') return x.g + ' pernah izin, jadi masih punya satu utang pertemuan dengan ' + x.m + '. Hari ini utang itu diganti: ' + x.m + ' menyetor surat ' + x.surat + ' ayat ' + x.dari + ' sampai ' + x.sampai + '. Laporkan sebagai sesi pengganti.';
    if (id === 'mukafaah') return x.cerita;
    if (id === 'tanyabug') return 'Ada laporan bug soal ' + x.m + '. Pembina bertanya kepada ' + x.g + ': "' + x.tanya + '" ' + (x.jawab ? x.g + ' tahu jawabannya: ' + x.jawab + '.' : x.g + ' tidak tahu. Yang mengurusnya: ' + PETUGAS[x.ke] + '.');
    if (id === 'konfirmasi') return 'Awal bulan, ' + x.g + ' mencocokkan jadwalnya. Jam belajar ' + x.m + ' sudah benar. Tetapi jam kosongnya belum tercatat: ' + namaHari(x.hari) + ' jam ' + titik(x.a) + ' sampai ' + titik(x.b) + '. Isi jam kosongnya, lalu konfirmasi.';
    if (id === 'invoice') return x.g + ' membutuhkan bukti penghasilan dari periode ' + x.periode + '. Buka invoice periode itu, lalu unduh.';
    if (id === 'peringkat') return x.g + ' sudah melaporkan sesi ' + x.m + ' dan ingin tahu berapa XP yang didapat dari sesi itu. Cari jawabannya di Riwayat XP, lalu pilih angkanya.';
    if (id === 'sertifikat') return x.g + ' baru menguji hafalan ' + x.m + '. ' + x.m + ' lulus ujian Juz ' + x.juz + ' dengan predikat ' + x.pr + '. Nama lengkapnya ' + x.nl + '. Buat sertifikatnya, lalu unduh.';
    if (id === 'waktu') return x.g + ' punya murid baru bernama ' + x.m + '. ' + x.m + ' bisa belajar ' + waktuTeks(x) + '. Isi jam belajarnya.';
    if (id === 'ubah') return x.m + ', murid ' + x.g + ', tadinya belajar ' + namaHari(x.dari) + ' jam ' + titik(x.jamDari) + '. Sekarang ' + x.m + ' minta ' + waktuTeks(x) + '. Ganti jadwalnya.';
    if (id === 'jam') return x.g + ' punya waktu kosong hari ' + namaHari(x.hari) + ', jam ' + titik(x.a) + ' sampai ' + titik(x.b) + ', dan siap menerima murid baru. Isi jam kosongnya.';
    if (id === 'catatan') return x.g + ' ingin mencatat data ' + x.m + '. Isi catatannya.';
    if (x.kh === 'H') return x.g + ' baru selesai mengajar ' + x.m + '. ' + x.m + ' hadir dan menyetor surat ' + x.surat + ' ayat ' + x.dari + ' sampai ' + x.sampai + '. Laporkan sesinya.';
    return x.kh === 'G' ? x.g + ' tidak bisa mengajar ' + x.m + ' hari ini. Laporkan sebagai Guru izin.' : 'Hari ini ' + x.m + ', murid ' + x.g + ', tidak ikut belajar. Laporkan sesinya.';
  }
  function isian(id, x) {
    if (id === 'tanyabug') return x.jawab ? [['Jawaban', x.jawab]] : [['Jawaban', 'Saya tidak tahu'], ['Teruskan ke', PETUGAS[x.ke]]];
    if (id === 'absen') return x.murid.map(function (v) { return [v.m, v.kh ? KH[v.kh] + (v.cap ? ' · capaian ' + v.cap : '') + (v.nil ? ' · nilai ' + v.nil : '') : 'jangan diisi']; });
    if (id === 'mukafaah') {
      if (x.bagian) return [['Murid', murid(x)], ['Bagian', x.bagian], ['Tulis', x.alasan]];
      if (x.kat === 'murid_kurang') return [['Periode', 'P76'], ['Bagian', KATEGORI[x.kat]], ['Nama lengkap murid', x.nl], ['Yang harus dibayar', x.selisih]];
      return [['Periode', 'P76'], ['Bagian', KATEGORI[x.kat]], ['Kekurangan', x.selisih ? x.selisih : 'dikosongkan'], ['Penjelasan', x.alasan]];
    }
    if (id === 'konfirmasi') return [['Jam kosong', namaHari(x.hari) + ' ' + titik(x.a) + ' sampai ' + titik(x.b)], ['Centang', 'jam murid dan jam kosong'], ['Terakhir', 'tekan Konfirmasi jadwal']];
    if (id === 'invoice') return [['Periode', x.periode], ['Tekan', 'Invoice, lalu Unduh PDF']];
    if (id === 'peringkat') return [['Buka', 'Peringkat, lalu Riwayat'], ['Cari', 'XP dari sesi ' + murid(x)]];
    if (id === 'sertifikat') return [['Murid', murid(x)], ['Juz', 'Juz ' + x.juz], ['Predikat', x.pr], ['Nama lengkap', x.nl], ['Terakhir', 'unduh sertifikatnya']];
    if (id === 'waktu' || id === 'ubah') return [['Murid', murid(x)]].concat(typeof x.jam === 'string' ? [['Hari', namaHari(x.hari)], ['Jam mulai', titik(x.jam)]] : x.hari.map(function (h) { return [HARI[h], titik(x.jam[h])]; }));
    if (id === 'jam') return [['Hari', namaHari(x.hari)], ['Mulai', titik(x.a)], ['Selesai', titik(x.b)]];
    if (id === 'catatan') return [['Murid', murid(x)]].concat(Object.keys(x.isi).map(function (f) { return [LABEL[f], x.isi[f]]; }));
    var r = [['Murid', murid(x)], ['Kehadiran', KH[x.kh]]];
    if (x.kh !== 'H') return r.concat([['Keterangan', x.cat]]);
    if (x.ganti) r.push(['Sesi pengganti', 'dicentang']);
    r.push(['Surat', x.surat], ['Ayat', x.dari + ' sampai ' + x.sampai], ['Penilaian', ASPEK.map(function (a, i) { return a[1] + ' ' + x.n[i]; }).join(', ')]);
    if (x.pr) r.push(['PR berikutnya', x.pr]);
    return r;
  }

  /* ---------- Kunci jawaban: null = benar, teks = yang belum sama ---------- */
  function periksa(id, x, rec) {
    var a = (rec[rec.length - 1] || {}).a || {}, d = a.p_data || {};
    if (id === 'absen') {
      var dapat = {}, keliru = [];
      (a.p_data || []).forEach(function (v) { dapat[v.kelas_id] = v; });
      x.murid.forEach(function (v, i) {
        var r = dapat[idAbsen(i)];
        if (!v.kh) { if (r) keliru.push(v.m + ' tidak ada jadwal, seharusnya dikosongkan'); return; }
        if (!r) keliru.push(v.m + ' belum diabsen');
        else if (r.kehadiran !== v.kh) keliru.push(v.m + ' seharusnya ' + KH[v.kh] + ', terisi ' + KH[r.kehadiran]);
        else if (v.cap && polos(r.capaian) !== polos(v.cap)) keliru.push('capaian ' + v.m + ' seharusnya ' + v.cap);
        else if (v.nil && String(r.nilai || '') !== v.nil) keliru.push('nilai ' + v.m + ' seharusnya ' + v.nil);
      });
      return keliru.length ? keliru.join('. ') + '.' : null;
    }
    if (id === 'mukafaah') {
      var akhir = rec[rec.length - 1] || {};
      if (x.bagian) {
        if (akhir.f !== 'guru_lapor_fee') return 'Yang diminta: lapor lewat "Ada yang keliru?" di kartu murid.';
        if (a.p_kelas_id !== ID_KELAS) return 'Murid yang dipilih belum benar. Yang diminta: ' + murid(x) + '.';
        var cat = String(a.p_catatan || '');
        if (cat.indexOf(x.bagian + ':') !== 0) return 'Bagian yang keliru seharusnya ' + x.bagian + '.';
        return polos(cat.slice(x.bagian.length + 1)).indexOf(polos(x.kata)) >= 0 ? null : 'Penjelasannya perlu menyebut "' + x.kata + '".';
      }
      if (akhir.f !== 'guru_koreksi_ajukan') return 'Yang diminta: "Ajukan koreksi" di tab Mukafaah.';
      if (a.p_kategori !== x.kat) return 'Bagian seharusnya "' + KATEGORI[x.kat] + '".';
      if (Number(a.p_selisih || 0) !== Number(x.selisih || 0)) return x.selisih ? 'Kekurangan seharusnya ' + x.selisih + '.' : 'Nominal seharusnya dikosongkan.';
      if (x.kat === 'murid_kurang') return polos(a.p_nama).indexOf(polos(x.kata)) >= 0 ? null : 'Nama muridnya seharusnya ' + x.kata + '.';
      return polos(a.p_alasan).indexOf(polos(x.kata)) >= 0 ? null : 'Penjelasannya perlu menyebut "' + x.kata + '".';
    }
    if (id === 'tanyabug') {
      var f = (rec[rec.length - 1] || {}).f;
      if (x.jawab) return f !== 'lapor_bug_jawab' ? 'Di soal ini ' + x.g + ' tahu jawabannya. Ketik lalu tekan "Kirim jawaban".' : polos(a.p_jawaban) === polos(x.jawab) ? null : 'Jawabannya seharusnya "' + x.jawab + '", tertulis "' + a.p_jawaban + '".';
      if (f !== 'lapor_bug_tidak_tahu') return 'Di soal ini ' + x.g + ' tidak tahu. Yang diminta: tekan "Saya tidak tahu".';
      return a.p_ke === x.ke + '@contoh.invalid' ? null : 'Seharusnya diteruskan ke ' + PETUGAS[x.ke] + '.';
    }
    if (id === 'invoice') return a.p_periode === x.periode ? null : 'Yang diminta periode ' + x.periode + ', yang diunduh periode ' + a.p_periode + '. Lihat tulisan periode di atas kartunya.';
    if (id === 'peringkat') return Number(a.p_jawab) === x.xp ? null : 'XP dari sesi ' + murid(x) + ' adalah ' + x.xp + ', yang dipilih ' + a.p_jawab + '. Lihat angka di sebelah kanan namanya.';
    if (id === 'sertifikat') {
      if (a.p_kelas_id !== ID_KELAS) return 'Murid yang dipilih belum benar. Yang diminta: ' + murid(x) + '.';
      if (Number(a.p_juz) !== x.juz) return 'Juz seharusnya ' + x.juz + ', terisi ' + a.p_juz + '.';
      if (a.p_predikat !== x.pr) return 'Predikat seharusnya ' + x.pr + ', terisi ' + a.p_predikat + '.';
      return polos(a.p_nama) === polos(x.nl) ? null : 'Nama lengkap seharusnya ' + x.nl + ', tertulis ' + a.p_nama + '.';
    }
    if (id === 'waktu' || id === 'ubah') {
      if (polos(a.p_peserta) !== polos(emailMurid)) return 'Murid yang dipilih belum benar. Yang diminta: ' + murid(x) + '.';
      var s = (a.p_sesi || []).slice().sort(function (p, q) { return p.hari - q.hari; });
      var ok = sama(s.map(function (v) { return v.hari + '=' + v.jam; }), x.hari.slice().sort().map(function (h) { return h + '=' + jamDi(x, h); }));
      return ok ? null : 'Anda mengisi: ' + s.map(function (v) { return HARI[v.hari] + ' ' + titik(v.jam); }).join(', ') + '. Yang diminta: ' + x.hari.map(function (h) { return HARI[h] + ' ' + titik(jamDi(x, h)); }).join(', ') + '.';
    }
    if (id === 'jam' || id === 'konfirmasi') {
      var per = {}; rec = rec.filter(function (r) { return r.f === 'guru_set_jam_kosong'; });
      if (!rec.length) return 'Jam kosong belum diisi. Yang diminta: ' + namaHari(x.hari) + ' ' + titik(x.a) + '-' + titik(x.b) + '.';
      rec.forEach(function (r) { per[r.a.p_hari] = (r.a.p_rentang || []).map(function (v) { return v.mulai + '-' + v.selesai; }).join(); });
      var benar = Object.keys(per).length === x.hari.length && x.hari.every(function (h) { return per[h] === x.a + '-' + x.b; });
      return benar ? null : 'Anda mengisi: ' + (Object.keys(per).map(function (h) { return HARI[h] + ' ' + (per[h].replace(/:/g, '.') || 'tanpa jam'); }).join('; ')) + '. Yang diminta: ' + namaHari(x.hari) + ' ' + titik(x.a) + '-' + titik(x.b) + '.';
    }
    if (a.p_kelas_id !== ID_KELAS) return 'Murid yang dipilih belum benar. Yang diminta: ' + murid(x) + '.';
    var mau = {}, salah = [];
    if (id === 'catatan') Object.keys(x.isi).forEach(function (f) { mau[f] = [LABEL[f], x.isi[f]]; });
    else {
      if (a.p_kehadiran !== x.kh) return 'Kehadiran yang diminta: ' + KH[x.kh] + '. Yang terpilih: ' + (KH[a.p_kehadiran] || '-') + '.';
      if (x.ganti && d.pengganti !== '1') return 'Kotak "Sesi pengganti" belum dicentang, jadi utang pertemuannya tidak berkurang.';
      if (x.kh !== 'H') mau.catatan_perbaikan = ['Keterangan', x.cat];
      else {
        mau = { surat: ['Surat', x.surat], ayat_dari: ['Ayat dari', x.dari], ayat_sampai: ['Ayat sampai', x.sampai] };
        ASPEK.forEach(function (p, i) { mau[p[0]] = [p[1], x.n[i]]; });
        if (x.pr) mau.target_pr = ['Target / PR', x.pr];
      }
    }
    Object.keys(mau).forEach(function (f) { if (polos(d[f]) !== polos(mau[f][1])) salah.push(mau[f][0] + ' seharusnya ' + mau[f][1] + (d[f] ? ', terisi ' + d[f] : ', masih kosong')); });
    return salah.length ? salah.join('. ') + '.' : null;
  }

  /* ---------- Data murid contoh, bentuknya sama dengan jawaban database ---------- */
  var ID_KELAS = -1, emailMurid = 'murid@contoh.invalid', LAIN = 'lain@contoh.invalid';
  function data(fn, args) {
    var s = baca(), x = soal(s);
    if (!x || !T() || !T().latihan()) return null;
    var id = s.m, ubah = id === 'ubah', adaJam = id !== 'waktu';
    if (id === 'absen' && fn === 'guru_kelas_saya') return { guru: { email: 'guru@contoh.invalid', nama: x.g }, periode: 'Contoh', lama: [], aktif: x.murid.map(function (v, i) {
      return { email: 'absen' + i + '@contoh.invalid', nama: v.m + ' (contoh)', jadwal_pasti: true, sesi: [{ hari: 1, jam: '15:00' }], pertemuan: 3,
        kelas: { kelas_id: idAbsen(i), status: 'aktif', periode: 'Contoh', program: 'Ziyadah', kelas: 'silver', sesi: 3, h: 3, i: 0, s: 0, a: 0, g: 0, catatan_sesi: [] } };
    }) };
    if (id === 'mukafaah') {
      if (fn === 'guru_mukafaah') {
        var jml = x.kat === 'murid_kurang' ? 70000 : 140000, hari = function (n) { return new Date(Date.now() + n * 864e5).toISOString().slice(0, 10); };
        return { skema: 'lama', tarif: [{ kelas: x.k, jadwal: 'weekday', tipe: 'PL', tarif: 70000 }], periode: [{ periode: 'P76', gelombang: 'G1', mulai: hari(-50), berakhir: hari(-21), cair: hari(-20), berjalan: false, total: jml,
          bayar: x.belumBayar ? null : { status: 'lunas', dibayar_tgl: hari(-20) }, rincian: [{ nama: 'Salman (contoh)', kelas: 'silver', jadwal: 'weekday', tipe: 'PL', tarif: 70000 }]
            .concat(x.kat === 'murid_kurang' ? [] : [{ nama: murid(x), kelas: x.k, jadwal: 'weekday', tipe: 'PL', tarif: 70000 }]) }] };
      }
      if (fn === 'guru_gaji_tambahan') return { koreksi: [], bukti: [], kembali: [] };
      if (fn === 'guru_rapat') return [];
    }
    if (id === 'invoice') {
      if (fn === 'guru_mukafaah') {
        var hr2 = function (n) { return new Date(Date.now() + n * 864e5).toISOString().slice(0, 10); };
        return { skema: 'lama', tarif: [], periode: [['P76', -50], ['P75', -80]].map(function (v) {
          return { periode: v[0], gelombang: 'G1', mulai: hr2(v[1]), berakhir: hr2(v[1] + 29), cair: hr2(v[1] + 30), total: x.tarif + 70000, bayar: { status: 'lunas', dibayar_tgl: hr2(v[1] + 30) },
            rincian: [{ nama: murid(x), kelas: x.k, jadwal: 'weekday', tipe: 'PL', tarif: x.tarif }, { nama: 'Salman (contoh)', kelas: 'silver', jadwal: 'weekday', tipe: 'PL', tarif: 70000 }] };
        }) };
      }
      if (fn === 'guru_gaji_tambahan') return { koreksi: [], bukti: [], kembali: [] };
      if (fn === 'guru_rapat') return [];
    }
    if (id === 'peringkat' && fn === 'guru_peringkat') {
      var hr = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10), lain = x.xp === 20 ? 15 : 20;
      return { aktif: 3, saya: { nama: x.g, xp: x.xp + lain + 5, posisi: 2, kurang: 120 - x.xp - lain }, papan: [{ posisi: 1, nama: 'Pengajar A (contoh)', xp: 125 }, { posisi: 2, nama: x.g, xp: x.xp + lain + 5, saya: true }, { posisi: 3, nama: 'Pengajar B (contoh)', xp: 5 }],
        rinci: { sesi: { kali: 2, xp: x.xp + lain }, buka: { kali: 1, xp: 5 } }, riwayat: [{ tanggal: hr, jenis: 'buka', xp: 5 }, { tanggal: hr, jenis: 'sesi', xp: x.xp, ket: murid(x) }, { tanggal: hr, jenis: 'sesi', xp: lain, ket: 'Salman (contoh)' }],
        soal: { tanya: 'Berapa XP dari sesi ' + murid(x) + '?', pilihan: [10, 15, 20] } };
    }
    if (id === 'tanyabug') {
      var kini = new Date().toISOString();
      if (fn === 'lapor_bug_daftar') return { owner: false, laporan: [], tugas: [{ id: 0, nama: 'Guru lain (contoh)', catatan: 'Data ' + x.m + ' (contoh) tidak sesuai.', harapan: '', ada_gambar: false, status: 'dikerjakan', dibuat_at: kini, tanya_at: 'contoh' + s.n,
        pertanyaan: x.tanya, pesan: [{ dari: 'Pembina', ke: x.g, jenis: 'tanya', isi: x.tanya, at: kini, saya: false }] }] };
      if (fn === 'lapor_bug_tujuan') return [{ email: 'lama@contoh.invalid', nama: PETUGAS.lama, urusan: 'peserta lama', jenis: 'petugas' }, { email: 'baru@contoh.invalid', nama: PETUGAS.baru, urusan: 'pendaftaran peserta baru', jenis: 'petugas' }];
    }
    if (fn === 'guru_konfirmasi_status') return id === 'konfirmasi' ? { bulan: new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 8) + '01', sudah: null, belum_jam: [] } : {};
    if (id === 'sertifikat' && fn === 'guru_sertifikat_murid') return { ttd: true, guru: x.g, daftar: [] };
    var sesi = (ubah ? x.dari : [1, 3]).map(function (h) { return { hari: h, jam: ubah ? x.jamDari : '15:00' }; });
    var kelas = { kelas_id: ID_KELAS, status: 'aktif', periode: 'Contoh', program: x.p || 'Ziyadah', kelas: x.k, sesi: 0, h: 0, i: 0, s: 0, a: 0, g: 0, catatan_sesi: [] };
    if (x.ganti) Object.assign(kelas, { sesi: 4, h: 3, g: 1, utang_pengganti: 1 });
    if (id === 'mukafaah') kelas.fee = { tarif: 70000, jadwal: 'weekday', tipe: 'PL' };
    if (fn === 'guru_kelas_saya') {
      var aktif = [{ email: LAIN, nama: 'Salman (contoh)', jadwal_pasti: true, sesi: [{ hari: 7, jam: '22:00' }], pertemuan: 0, kelas: { kelas_id: -2, status: 'aktif', periode: 'Contoh', program: 'Tahsin', kelas: 'silver' } }];
      if (x.m) aktif.unshift({ email: emailMurid, nama: murid(x), jadwal_pasti: adaJam, sesi: adaJam ? sesi : [], pertemuan: 0, kelas: kelas });
      return { guru: { email: 'guru@contoh.invalid', nama: x.g }, periode: 'Contoh', aktif: aktif, lama: [] };
    }
    if (fn === 'guru_jadwal_mingguan') {
      var js = [{ hari: 7, jam: '22:00', menit: 10, peserta_email: LAIN, nama: 'Salman (contoh)', kelas: 'silver' }];
      if (x.m && adaJam) js = js.concat(sesi.map(function (v) { return { hari: v.hari, jam: v.jam, menit: MENIT[x.k], peserta_email: emailMurid, nama: murid(x), kelas: x.k }; }));
      return { kapasitas_menit: 420, terisi_menit: 0, sesi: js, kosong: [], log: [], menunggu: id === 'waktu' ? [{ email: emailMurid, nama: murid(x), kelas: x.k }] : [] };
    }
    if (fn === 'guru_kelas_detail' && args && args.p_peserta === LAIN) return { email: LAIN, nama: 'Salman (contoh)', wa: '', jadwal_pasti: true, sesi: [{ hari: 7, jam: '22:00' }], riwayat: [{ kelas_id: -2, status: 'aktif', periode: 'Contoh', program: 'Tahsin', kelas: 'silver', catatan_sesi: [] }] };
    if (fn === 'guru_kelas_detail') return { email: emailMurid, nama: murid(x), wa: '', jadwal_pasti: true, sesi: sesi, riwayat: [kelas] };
    return null;
  }

  /* ---------- Langkah: s = unsur yang ditekan, ok = sudah benar?, t = perintah, mau = nilai yang diminta ---------- */
  function q(s) { return document.querySelector(s); }
  function panel(s) { return q('dialog.gk-panel[open] ' + s); }
  function kartu(x) { return [].filter.call(document.querySelectorAll('#gkApp .gk-kartu'), function (c) { return c.querySelector('.gk-nama b').textContent === murid(x); })[0]; }
  function tab(nama, label) { return { s: function () { return q('.gk-seg [data-tab="' + nama + '"]'); }, t: 'Tekan tulisan **' + label + '**.', ok: function () { return !!panel('form') || (q('.gk-seg [data-tab="' + nama + '"]') || { getAttribute: function () {} }).getAttribute('aria-selected') === 'true'; } }; }
  function dariKartu(x, aksi, label, siap) { return { s: function () { var c = kartu(x); return c && c.querySelector('[data-aksi="' + aksi + '"]'); }, t: 'Cari nama **' + murid(x) + '**, lalu tekan **' + label + '**.', ok: function () { return !!panel(siap); } }; }
  function nilai(sel, mau, t, tulisan) { return { s: function () { return panel(sel); }, t: t, mau: mau, ketik: !!tulisan, ok: function () { var e = panel(sel); return !!e && (tulisan ? polos(e.value) === polos(mau) : e.value === mau); } }; }
  function radio(nama, v, t) { return { s: function () { var e = panel('[name="' + nama + '"][value="' + v + '"]'); return e && e.closest('label'); }, t: t, ok: function () { var e = panel('[name="' + nama + '"][value="' + v + '"]'); return !!e && e.checked; } }; }
  function simpan(label, t) { return { s: function () { return panel('[type="submit"]'); }, t: (t ? t + ' ' : '') + 'Terakhir, tekan **' + label + '**.', ok: function () { return false; }, akhir: true }; }
  function tekan(h) { var b = panel('.gk-aw-hari [data-h="' + h + '"]'); return !!b && b.getAttribute('aria-pressed') === 'true'; }

  function langkahWaktu(x) {
    var a = [], paket = sama(x.hari, KJ) ? 'Senin–Jumat' : (sama(x.hari, AP) ? 'Sabtu–Minggu' : ''), beda = typeof x.jam !== 'string';
    if (paket) a.push({ s: function () { return panel('[data-paket="' + x.hari.join() + '"]'); }, t: 'Hari belajarnya ' + namaHari(x.hari) + '. Tekan **' + paket + '**.', ok: function () { return !!panel('.gk-aw-hari') && [1, 2, 3, 4, 5, 6, 7].every(function (h) { return tekan(h) === (x.hari.indexOf(h) >= 0); }); } });
    else {
      x.hari.forEach(function (h) { a.push({ s: function () { return panel('.gk-aw-hari [data-h="' + h + '"]'); }, t: 'Tekan hari **' + HARI[h].slice(0, 3) + '** (' + HARI[h] + ').', ok: function () { return tekan(h); } }); });
      [1, 2, 3, 4, 5, 6, 7].forEach(function (h) { if (x.hari.indexOf(h) < 0) a.push({ s: function () { return panel('.gk-aw-hari [data-h="' + h + '"]'); }, t: HARI[h] + ' tidak dipakai. Tekan **' + HARI[h].slice(0, 3) + '** supaya tidak terpilih.', ok: function () { return !!panel('.gk-aw-hari') && !tekan(h); } }); });
    }
    a.push({
      s: function () { var c = panel('[data-beda]'); return c && c.closest('label'); }, t: beda ? 'Jam tiap harinya tidak sama. Centang **Jam berbeda tiap hari**.' : 'Jamnya sama setiap hari. Hilangkan centang **Jam berbeda tiap hari**.',
      ok: function () { var c = panel('[data-beda]'); return !!panel('.gk-aw-hari') && (c ? c.checked === beda : !beda); }
    });
    (beda ? x.hari : ['s']).forEach(function (h) {
      var j = jamDi(x, h).split(':'), w = '.gk-aw-jam[data-k="' + h + '"] select:nth-of-type(', un = beda ? ' untuk ' + HARI[h] : '';
      a.push(nilai(w + '1)', j[0], 'Tekan kotak **jam**' + un + ', lalu pilih angka **' + j[0] + '**.'), nilai(w + '2)', j[1], 'Tekan kotak **menit**' + un + ', lalu pilih angka **' + j[1] + '**.'));
    });
    a.push(simpan('Simpan', 'Sudah benar: ' + waktuTeks(x) + '.'));
    return a;
  }
  function cek(nama, t) { return { s: function () { var e = panel('[name="' + nama + '"]'); return e && e.closest('label'); }, t: t, ok: function () { var e = panel('[name="' + nama + '"]'); return !!e && e.checked; } }; }
  function idAbsen(i) { return -11 - i; }
  function langkahAbsen(x) {
    var a = [tab('aktif', 'Murid aktif'), { s: function () { return q('#gkApp .gk-absen-btn'); }, t: 'Tekan **Absen semua murid**.', ok: function () { return !!panel('.gk-absen-list'); } }];
    var semua = x.murid.every(function (v) { return v.kh; }) && x.murid.some(function (v) { return v.kh === 'H'; });
    var pilih = function (v, i, t) { return radio('kh' + i, v.kh, t); };
    if (semua) {
      /* Yang tidak hadir dipilih dulu; "Semua hadir" hanya mengisi yang masih kosong. */
      x.murid.forEach(function (v, i) { if (v.kh !== 'H') a.push(pilih(v, i, v.m + ' tidak hadir. Di baris ' + v.m + ', tekan **' + KH[v.kh] + '**.')); });
      a.push({ s: function () { return panel('[data-semua]'); }, t: 'Sisanya hadir. Tekan **Semua hadir**.', ok: function () { var b = document.querySelectorAll('dialog.gk-panel[open] .gk-absen-baris'); return !!b.length && [].every.call(b, function (r) { return r.querySelector('input:checked'); }); } });
    } else x.murid.forEach(function (v, i) {
      if (v.kh) a.push(pilih(v, i, 'Di baris ' + v.m + ', tekan **' + KH[v.kh] + '**.' + (x.murid.some(function (m) { return !m.kh; }) && !i ? ' Ada murid yang tidak dijadwalkan, jadi jangan pakai "Semua hadir".' : '')));
    });
    x.murid.forEach(function (v, i) {
      if (v.cap) a.push(nilai('[name="cap' + i + '"]', v.cap, 'Di baris ' + v.m + ', tekan kotak **Capaian**, lalu ketik: **' + v.cap + '**', true));
      if (v.nil) a.push(nilai('[name="nil' + i + '"]', v.nil, 'Di baris ' + v.m + ', tekan kotak **Nilai**, lalu ketik **' + v.nil + '**', true));
    });
    return a.concat([simpan('Simpan absen', 'Lalu akan muncul pertanyaan, tekan **OK**.')]);
  }
  function langkahMukafaah(x) {
    if (x.bagian) return [tab('aktif', 'Murid aktif'),
      { s: function () { var c = kartu(x); return c && c.querySelector('[data-aksi="fee"]'); }, t: 'Di kartu **' + murid(x) + '**, tekan **Ada yang keliru?**', ok: function () { return !!panel('[name="bagian"]'); } },
      radio('bagian', x.bagian, 'Tekan **' + x.bagian + '**.'),
      nilai('[name="cat"]', x.alasan, 'Tekan kotak **Seharusnya bagaimana?**, lalu ketik: **' + x.alasan + '**', true), simpan('Kirim ke Pembina')];
    var a = [tab('mukafaah', 'Mukafaah'),
      { s: function () { return q('#gkApp .gk-mk-kartu .gk-mk-aksi .gk-mk-item'); }, t: 'Di kartu periode **P76**, tekan **Ajukan koreksi**.', ok: function () { return !!panel('[name="kategori"]'); } },
      nilai('[name="kategori"]', x.kat, 'Tekan kotak **Bagian yang belum sesuai**, lalu pilih **' + KATEGORI[x.kat] + '**.')];
    if (x.kat === 'murid_kurang') return a.concat([nilai('[name="murid"]', x.nl, 'Tekan kotak **Nama lengkap murid**, lalu ketik: **' + x.nl + '**', true),
      nilai('[name="selisih"]', x.selisih, 'Tekan kotak **Berapa yang harus dibayar**, lalu ketik **' + x.selisih + '**. Jumlahnya langsung terlihat di bawahnya.', true), simpan('Kirim ke Finance')]);
    if (x.selisih) a.push(nilai('[name="selisih"]', x.selisih, 'Tekan kotak **Perkiraan kekurangan**, lalu ketik **' + x.selisih + '**', true));
    return a.concat([nilai('[name="alasan"]', x.alasan, 'Tekan kotak **Penjelasan**, lalu ketik: **' + x.alasan + '**', true), simpan('Kirim ke Finance')]);
  }
  function langkahSertifikat(x) {
    var hasilSrt = function (s) { return q('dialog.srt[open] ' + s); };
    return [tab('aktif', 'Murid saya'), dariKartu(x, 'sertifikat', 'Sertifikat juz', '[name="juz"]'),
      nilai('[name="juz"]', String(x.juz), 'Tekan kotak **Juz yang lulus ujian**, lalu pilih **Juz ' + x.juz + '**.'),
      radio('predikat', x.pr, 'Tekan predikatnya: **' + x.pr + '**.'),
      nilai('[name="nama"]', x.nl, 'Nama ini yang tercetak. Hapus isinya, lalu ketik nama lengkap: **' + x.nl + '**', true),
      { s: function () { return panel('[type="submit"]'); }, t: 'Tekan **Buat sertifikat**. Lalu akan muncul pertanyaan, tekan **OK**.', ok: function () { return !!hasilSrt('.srt-unduh'); } },
      { s: function () { return hasilSrt('.srt-unduh'); }, t: 'Sertifikatnya muncul sebentar lagi. Setelah gambarnya tampil, tekan **Unduh sertifikat**.', ok: function () { return false; }, akhir: true }];
  }
  function langkahPeringkat(x) {
    return [{ s: function () { return q('.pf-tabbar [data-tab="peringkat"]'); }, t: 'Di menu paling bawah, tekan **Peringkat**.', ok: function () { return terlihat(q('#prApp [data-pr-tab]')); } },
      { s: function () { return q('#prApp [data-pr-tab="riwayat"]'); }, t: 'Posisi dan XP Anda ada di atas. Untuk melihat asal XP, tekan **Riwayat**.', ok: function () { return terlihat(q('#prApp [data-pr-jawab]')); } },
      { s: function () { return q('#prApp [data-pr-jawab="' + x.xp + '"]'); }, t: 'Di daftar, sesi **' + murid(x) + '** tertulis **+' + x.xp + '**. Jadi tekan **' + x.xp + ' XP**.', ok: function () { return false; }, akhir: true }];
  }
  function langkahInvoice(x) {
    var tombolInv = function () { var k = [].filter.call(document.querySelectorAll('#gkApp .gk-mk-kartu'), function (c) { return c.querySelector('.gk-mk-kepala b').textContent.indexOf(x.periode) === 0; })[0]; return k && k.querySelector('.gk-mk-invoice'); };
    return [tab('mukafaah', 'Mukafaah'),
      { s: tombolInv, t: 'Cari kartu periode **' + x.periode + '**, lalu tekan **Invoice**.', ok: function () { return !!q('dialog.iv[open]'); } },
      { s: function () { return q('dialog.iv[open] .iv-tbl.utama'); }, t: 'Periksa periode, daftar murid, dan totalnya. Lalu tekan **Unduh PDF / cetak**.', ok: function () { return false; }, akhir: true }];
  }
  function langkahTanyaBug(x) {
    var lb = function (s) { return q('dialog.lb[open] ' + s); }, tb = function (t) { return [].filter.call(document.querySelectorAll('dialog.lb[open] .lb-dua button'), function (b) { return b.textContent === t; })[0]; };
    var a = [{ s: function () { return q('#mtoKabar .lb-jawab'); }, t: 'Kartu ini muncul bila ada pertanyaan untuk Anda. Tekan **Baca dan jawab**.', ok: function () { return !!lb('#lbJawab'); } }];
    if (x.jawab) return a.concat([{ s: function () { return lb('#lbJawab'); }, t: 'Anda tahu jawabannya. Tekan kotak ini, lalu ketik: **' + x.jawab + '**', mau: x.jawab, ketik: true, ok: function () { var e = lb('#lbJawab'); return !!e && polos(e.value) === polos(x.jawab); } },
      { s: function () { return tb('Kirim jawaban'); }, t: 'Tekan **Kirim jawaban**.', ok: function () { return false; }, akhir: true }]);
    return a.concat([{ s: function () { return tb('Saya tidak tahu'); }, t: 'Tidak tahu juga tidak apa-apa. Tekan **Saya tidak tahu**.', ok: function () { return !!lb('[name="lbKe"]'); } },
      { s: function () { var e = lb('[value="' + x.ke + '@contoh.invalid"]'); return e && e.closest('label'); }, t: 'Pilih yang mungkin tahu. Tekan **' + PETUGAS[x.ke] + '**.', ok: function () { var e = lb('[value="' + x.ke + '@contoh.invalid"]'); return !!e && e.checked; } },
      { s: function () { return tb('Kirim'); }, t: 'Tekan **Kirim**. Pertanyaannya pindah ke admin itu.', ok: function () { return false; }, akhir: true }]);
  }
  function langkahKonfirmasi(x) {
    var h = x.hari[0], brs = '.gk-rentang-baris:last-child label:nth-of-type(', adaBaris = function () { return !!panel('.gk-rentang-baris'); };
    return [{ s: function () { return q('#gkApp [data-konfirmasi]'); }, t: 'Tekan **Cocokkan sekarang**.', ok: function () { return !!panel('.gk-kj-hari'); } },
      { s: function () { return panel('.gk-kj-hari [data-h="' + h + '"] button'); }, t: 'Jam murid sudah cocok, tetapi jam kosong ' + HARI[h] + ' belum tercatat. Di baris **' + HARI[h] + '**, tekan **Isi**.', ok: function () { return !!panel('.gk-rentang'); } },
      { s: function () { return panel('[data-cepat="' + x.cepat + '"]'); }, t: 'Tekan **+ ' + CEPAT[x.cepat] + '** (' + titik(x.a) + ' sampai ' + titik(x.b) + ').', ok: adaBaris },
      { s: function () { return panel('form [type="submit"]'); }, t: 'Tekan **Simpan**.', ok: function () { return !panel('.gk-rentang') && !!panel('.gk-kj-hari [data-h="' + h + '"].ada'); } },
      cek('kj_murid', 'Jam belajar murid sudah benar. Centang **Jam semua murid sudah cocok**.'), cek('kj_kosong', 'Jam kosong sekarang juga benar. Centang **Jam kosong di atas sudah cocok**.'),
      { s: function () { return panel('[data-kj-kirim]'); }, t: 'Terakhir, tekan **Konfirmasi jadwal**.', ok: function () { return false; }, akhir: true }];
  }
  function langkah(id, x) {
    if (id === 'konfirmasi') return langkahKonfirmasi(x);
    if (id === 'peringkat') return langkahPeringkat(x);
    if (id === 'invoice') return langkahInvoice(x);
    if (id === 'tanyabug') return langkahTanyaBug(x);
    if (id === 'sertifikat') return langkahSertifikat(x);
    if (id === 'absen') return langkahAbsen(x);
    if (id === 'mukafaah') return langkahMukafaah(x);
    if (id === 'waktu') return [tab('jadwal', 'Jadwal'), { s: function () { return q('#gkApp [aria-label="Isi jam ' + murid(x) + '"]'); }, t: 'Ini daftar murid yang belum punya jam. Di sebelah nama **' + murid(x) + '**, tekan **Isi jam**.', ok: function () { return !!panel('.gk-aw-hari'); } }].concat(langkahWaktu(x));
    if (id === 'ubah') return [tab('aktif', 'Murid aktif'), dariKartu(x, 'waktu', 'Ubah waktu', '.gk-aw-hari')].concat(langkahWaktu(x));
    if (id === 'catatan') return [tab('aktif', 'Murid aktif'), dariKartu(x, 'edit', 'Catatan', '.gk-form-edit [name="target"]')].concat(Object.keys(x.isi).map(function (f) {
      return f === 'predikat' ? nilai('.gk-form-edit [name="predikat"]', x.isi[f], 'Tekan kotak **Predikat**, lalu pilih **' + x.isi[f] + '**.')
        : nilai('.gk-form-edit [name="' + f + '"]', x.isi[f], 'Tekan kotak **' + LABEL[f] + '**, lalu ketik: **' + x.isi[f] + '**', true);
    }), [simpan('Simpan perubahan')]);
    if (id === 'jam') {
      var h0 = x.hari[0], brs = '.gk-rentang-baris:last-child label:nth-of-type(', adaBaris = function () { return !!panel('.gk-rentang-baris'); };
      var a = [tab('jadwal', 'Jadwal'),
        { s: function () { return q('#gkApp .gk-hari-tab button:nth-child(' + h0 + ')'); }, t: 'Pilih hari. Tekan **' + HARI[h0].slice(0, 3) + '** (' + HARI[h0] + ').', ok: function () { var b = q('#gkApp .gk-hari-tab button:nth-child(' + h0 + ')'); return !!b && b.getAttribute('aria-selected') === 'true'; } },
        { s: function () { return q('#gkApp .gk-hari-kepala .gk-tulis'); }, t: 'Tekan **Atur jam kosong**.', ok: function () { return !!panel('.gk-rentang'); } }];
      if (x.cepat != null) a.push({ s: function () { return panel('[data-cepat="' + x.cepat + '"]'); }, t: 'Jam ' + titik(x.a) + ' sampai ' + titik(x.b) + ' sudah ada tombolnya. Tekan **+ ' + CEPAT[x.cepat] + '**.', ok: adaBaris });
      else a.push({ s: function () { return panel('[data-tambah]'); }, t: 'Tekan **+ Tambah jam lain**.', ok: adaBaris });
      a.push(nilai(brs + '1) select', x.a, 'Tekan kotak **Mulai**, lalu pilih **' + titik(x.a) + '**.'), nilai(brs + '2) select', x.b, 'Tekan kotak **Selesai**, lalu pilih **' + titik(x.b) + '**.'));
      x.hari.slice(1).forEach(function (h) { a.push({ s: function () { return panel('.gk-salin-hari [data-hari="' + h + '"]'); }, t: 'Hari ' + HARI[h] + ' jamnya sama. Tekan **' + HARI[h].slice(0, 3) + '** supaya ikut terisi.', ok: function () { var b = panel('.gk-salin-hari [data-hari="' + h + '"]'); return !!b && b.getAttribute('aria-pressed') === 'true'; } }); });
      return a.concat([simpan('Simpan')]);
    }
    var l = [tab('aktif', 'Murid aktif'), dariKartu(x, 'lapor', 'Lapor sesi', '.gk-form-sesi'), radio('kehadiran', x.kh, 'Tekan **' + KH[x.kh] + '**.')];
    if (x.kh !== 'H') return l.concat([nilai('[name="catatan_perbaikan"]', x.cat, 'Tekan kotak **Keterangan**, lalu ketik alasannya: **' + x.cat + '**', true), simpan('Simpan jurnal')]);
    if (x.ganti) l.push(cek('pengganti', 'Ini mengganti pertemuan yang tadinya Guru izin. Centang **Sesi pengganti**.'));
    l.push(nilai('[name="surat"]', x.surat, (x.ganti ? '' : x.m + ' hadir, jadi pilihan **Hadir** dibiarkan. ') + 'Tekan kotak **Surat**, lalu cari dan pilih **' + x.surat + '**.'),
      nilai('[name="ayat_dari"]', x.dari, 'Tekan kotak **Ayat dari**, lalu ketik **' + x.dari + '**', true), nilai('[name="ayat_sampai"]', x.sampai, 'Tekan kotak **Ayat sampai**, lalu ketik **' + x.sampai + '**', true));
    ASPEK.forEach(function (p, i) { l.push(radio(p[0], x.n[i], 'Beri nilai **' + p[1] + '**. Tekan angka **' + x.n[i] + '**.' + (i ? '' : ' Angka 5 paling bagus.'))); });
    if (x.pr) l.push(nilai('[name="target_pr"]', x.pr, 'Tekan kotak **Target / PR**, lalu ketik: **' + x.pr + '**', true));
    return l.concat([simpan('Simpan jurnal')]);
  }

  /* ---------- Lapisan pemandu ----------
   * TANPA hitungan koordinat layar: di iPhone, saat keyboard terbuka, elemen "fixed" bergeser dan garis penunjuk meleset.
   * Garis kuning dipasang pada unsurnya sendiri (kelas ct-target) dan kartu petunjuk diselipkan tepat di atasnya,
   * jadi keduanya selalu ikut bergerak bersama. */
  var jalan = null, dlgAktif = null; /* jalan = {s, x, daftar, i, ...} */
  function tandai(e) {
    if (jalan.target === e && e && e.classList.contains('ct-target')) return;
    if (jalan.target) jalan.target.classList.remove('ct-target');
    jalan.target = e; if (e) e.classList.add('ct-target');
  }
  function hentikan() {
    if (jalan) { clearInterval(jalan.jam); if (!jalan.mandiri) tandai(null); jalan.lapis.remove(); }
    jalan = null; document.body.classList.remove('mto-contoh', 'mto-mandiri');
  }
  function buatLapis(s, x, mandiri) {
    var lapis = el('div', 'ct' + (mandiri ? ' ct-mandiri' : ' ct-pandu')), kt = el('div', 'ct-kartu');
    jalan = { s: s, x: x, lapis: lapis, kartu: kt, mandiri: mandiri, daftar: langkah(s.m, x), i: 0, no: 0, target: null };
    lapis.appendChild(kt);
    if (!mandiri) document.body.classList.add('mto-contoh');
    document.body.classList.toggle('mto-mandiri', mandiri);
  }
  /* Coba sendiri: lapisan berada di dalam dialog yang terbuka; di luar dialog tombolnya tidak bisa ditekan. */
  function tempel() {
    var d = document.querySelectorAll('dialog[open]'), induk = d[d.length - 1] || document.body;
    if (jalan.lapis.parentNode !== induk) induk.appendChild(jalan.lapis);
  }
  /* Baris yang memuat target: naik sampai induknya susunan atas-bawah, supaya kartu tidak merusak kolom atau deretan tombol. */
  function barisDari(e) {
    var n = e.closest('label') || e;
    while (n.parentElement && !n.parentElement.matches('form, .gk-panel-isi, .gk-panel-badan, body')) {
      var g = getComputedStyle(n.parentElement);
      if (g.display === 'block' || (g.display === 'flex' && g.flexDirection === 'column')) { if (!n.parentElement.matches('label, button')) break; }
      n = n.parentElement;
    }
    return n;
  }
  function sisipkan(e) {
    var b = barisDari(e);
    if (b.previousElementSibling === jalan.lapis) return false;
    b.parentNode.insertBefore(jalan.lapis, b); return true;
  }
  /* Hanya target dan kartu petunjuk yang bisa ditekan; ketukan lain ditahan. */
  ['click', 'mousedown'].forEach(function (jenis) {
    document.addEventListener(jenis, function (ev) {
      var J = jalan; if (!J || J.mandiri || J.selesai || dlgAktif) return;
      var t = ev.target, lbl = J.target && J.target.closest('label');
      if (!terlihat(J.lapis)) return; /* kartu petunjuk hilang: jangan membuat layar seperti beku */
      /* Sedang mengetik lalu mengetuk tempat lain: biarkan keyboard menutup supaya angka yang salah bisa diberitahukan. */
      if (jenis === 'mousedown' && J.target && J.target === document.activeElement) return;
      if (J.lapis.contains(t) || (J.target && (J.target.contains(t) || (lbl && lbl.contains(t))))) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (jenis === 'click') salah('Bukan di situ. Tekan yang bergaris kuning.');
    }, true);
  });
  function mulaiPandu(s, x) {
    hentikan(); buatLapis(s, x, false);
    var J = jalan, kt = J.kartu;
    J.atas = el('p', 'ct-atas'); J.teks = el('p', 'ct-teks'); J.salah = el('p', 'ct-salah'); J.salah.hidden = true;
    J.teks.setAttribute('aria-live', 'polite'); J.salah.setAttribute('role', 'alert');
    J.ketik = tombol('ct-ketik', 'Ketikkan untuk saya', function () {
      var l = J.daftar[J.i], e = l && l.s(); if (!e) return;
      e.value = l.mau; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); J.isiAt = 0;
    });
    var aksi = el('div', 'ct-aksi');
    aksi.append(tombol('ct-kecil', 'Lihat soal', function () { bukaSoal(s, true); }), J.ketik, tombol('ct-kecil', 'Keluar', keluar));
    kt.append(J.atas, J.teks, J.salah, aksi, el('div', 'ct-jari', '👇'));
    masuk(0); J.jam = setInterval(detak, 150); detak();
  }
  function tulisanPilihan(e, v) { if (e.tagName !== 'SELECT') return v; var o = [].filter.call(e.options, function (o) { return o.value === v; })[0]; return o ? o.textContent : v; }
  function salah(t) { if (!jalan || jalan.mandiri) return; jalan.salah.textContent = t || ''; jalan.salah.hidden = !t; }
  function masuk(i) {
    var J = jalan; J.i = i; J.sejak = Date.now(); J.awal = undefined; J.baru = true; J.isiAt = 0; J.nilaiLalu = undefined; tandai(null); salah('');
  }
  function detak() {
    var J = jalan; if (!J || J.mandiri || J.selesai) return;
    if (dlgAktif) return;
    var l = J.daftar[J.i], e = l.s();
    document.body.classList.toggle('mto-contoh', J.no === 0 || terlihat(J.lapis));
    if (e && J.awal === undefined) J.awal = e.value || '';
    if (e && l.mau != null && e.value !== J.nilaiLalu) { J.nilaiLalu = e.value; if (!J.baru) { J.isiAt = Date.now(); salah(''); } }
    if (l.ok()) {
      /* Ketikan: tunggu berhenti sebentar, supaya "10" tidak dianggap selesai di angka "1". */
      if (l.ketik && Date.now() - J.isiAt < 900) return;
      if (l.ketik && document.activeElement === e) e.blur();
      if (J.i + 1 < J.daftar.length) { masuk(J.i + 1); detak(); }
      return;
    }
    /* Ketikan yang belum selesai tidak disalahkan: tunggu kotaknya ditinggalkan. */
    if (l.mau != null && e && e.value && e.value !== J.awal && (!l.ketik || document.activeElement !== e)) salah((l.ketik ? 'Tertulis "' : 'Terpilih "') + titik(tulisanPilihan(e, e.value)) + '". Yang diminta "' + titik(tulisanPilihan(e, l.mau)) + '". Coba lagi.');
    if (!terlihat(e)) {
      if (Date.now() - J.sejak > 6000) bukaSoal(J.s); /* tersesat: mulai lagi dari soal */
      return;
    }
    J.sejak = Date.now();
    if (J.baru) {
      J.baru = false; J.no++;
      J.atas.textContent = 'Contoh ' + (J.s.n + 1) + ' · Langkah ' + J.no; tebal(J.teks, l.t); J.ketik.hidden = !l.ketik;
      tandai(e); sisipkan(e);
      J.lapis.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
    } else { tandai(e); sisipkan(e); } /* halaman menggambar ulang: pasang lagi tanpa menggeser layar */
  }

  /* ---------- Coba sendiri: hanya soal di atas layar, tanpa sorotan ---------- */
  function mulaiSendiri(s, x) {
    hentikan(); buatLapis(s, x, true);
    var kt = jalan.kartu, p = el('p', 'ct-teks'), aksi = el('div', 'ct-aksi');
    tebal(p, isian(s.m, x).map(function (v) { return v[0] + ': **' + v[1] + '**'; }).join(' · '));
    aksi.append(tombol('ct-ketik', 'Bantu saya', function () { hentikan(); siapkan({ m: s.m, n: s.n }, x); }), tombol('ct-kecil', 'Lihat soal', function () { bukaSoal(s, true); }), tombol('ct-kecil', 'Keluar', keluar));
    kt.append(el('p', 'ct-atas', 'Coba sendiri: ' + misi(s.m).judul), p, aksi);
    tempel(); jalan.jam = setInterval(function () { if (jalan && !dlgAktif) tempel(); }, 150);
  }

  /* ---------- Layar soal dan hasil ---------- */
  function tutupDialog() { if (dlgAktif) { var d = dlgAktif; dlgAktif = null; if (d.open) d.close(); d.remove(); } }
  function layar(judul, isi, tbl, saatBatal) {
    tutupDialog();
    var d = el('dialog', 'tur-misi ct-layar'), w = el('div', 'tur-misi-isi'), h = el('h2', '', judul);
    w.appendChild(h); isi.concat(tbl).forEach(function (n) { if (n) w.appendChild(n); });
    d.setAttribute('aria-label', judul); d.appendChild(w); document.body.appendChild(d); dlgAktif = d;
    d.addEventListener('cancel', function (e) { e.preventDefault(); if (saatBatal) saatBatal(); });
    d.showModal();
  }
  function tabel(id, x) {
    var dl = el('dl', 'ct-isian');
    isian(id, x).forEach(function (v) { var r = el('div'); r.append(el('dt', '', v[0]), el('dd', '', v[1])); dl.appendChild(r); });
    return dl;
  }
  function bukaSoal(s, sedang) {
    var x = soal(s); if (!x) { keluar(); return; }
    if (!sedang) hentikan();
    layar((s.sendiri ? 'Coba sendiri' : 'Contoh ' + (s.n + 1) + ' dari ' + SOAL[s.m].length), [
      el('p', 'tur-misi-ket', misi(s.m).judul), el('p', 'ct-cerita', cerita(s.m, x)), el('b', 'ct-sub', 'Yang harus diisi'), tabel(s.m, x),
      sedang ? null : el('p', 'tur-misi-ket', s.sendiri ? 'Kali ini tanpa penunjuk. Kalau bingung, tekan "Bantu saya".' : 'Nanti tombol yang harus ditekan diberi garis kuning. Ikuti satu per satu. Ini murid contoh, jadi tidak ada data asli yang berubah.')
    ], sedang ? [tombol('tur-lanjut', 'Lanjutkan', tutupDialog)] : [
      tombol('tur-lanjut', s.sendiri ? 'Mulai' : 'Mulai, tunjukkan caranya', function () { siapkan(s, x); }), tombol('tur-lewati', 'Keluar latihan', keluar)
    ], sedang ? tutupDialog : keluar);
  }
  /* Bersihkan hasil soal sebelumnya, muat murid contoh, lalu mulai saat kartunya sudah tampil. */
  var menyiapkan = false;
  function siapkan(s, x) {
    menyiapkan = true; tutupDialog();
    document.querySelectorAll('dialog.gk-panel[open], dialog.srt[open], dialog.iv[open]').forEach(function (d) { d.close(); });
    if (window.MTO_SERTIFIKAT) window.MTO_SERTIFIKAT.diunduh = false;
    T().bersih(); tulis(s);
    if (window.MTO_TAMPILKAN_TAB) window.MTO_TAMPILKAN_TAB('saya'); /* semua latihan dimulai dari halaman Saya */
    if (window.MTO_PERINGKAT) window.MTO_PERINGKAT.awal();
    var tb = q('.gk-seg [data-tab="aktif"]'); if (tb) tb.click(); /* kotak cari hanya ada di tab ini */
    var c = q('#gkApp .gk-cari'); if (c && c.value) { c.value = ''; c.dispatchEvent(new Event('input', { bubbles: true })); }
    if (window.MTO_GURU_KELAS) window.MTO_GURU_KELAS.muat();
    if (window.MTO_LAPOR) window.MTO_LAPOR.muat();
    var coba = 0, nama = x.m ? murid(x) : (x.murid ? x.murid[0].m + ' (contoh)' : 'Salman (contoh)'), jumlah = x.murid ? x.murid.length : (x.m ? 2 : 1), tunggu = setInterval(function () {
      var siap = !!kartu({ m: nama.replace(' (contoh)', '') }) && document.querySelectorAll('#gkApp .gk-daftar:not(.gk-daftar-lama) .gk-kartu').length === jumlah; /* judul kelompok bukan kartu */
      if (!siap && coba++ < 40) return;
      clearInterval(tunggu); menyiapkan = false;
      if (!siap) { layar('Contoh belum bisa dibuka', [el('p', 'ct-cerita', 'Periksa internet Anda, lalu coba lagi.')], [tombol('tur-lanjut', 'Coba lagi', function () { siapkan(s, x); }), tombol('tur-lewati', 'Keluar latihan', keluar)], keluar); return; }
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (s.sendiri) mulaiSendiri(s, x); else mulaiPandu(s, x);
    }, 150);
  }
  function tandaSelesai(id) {
    try {
      localStorage.setItem('mto_misi:guru:' + id, '1');
      /* Antrean XP per akun (satu HP bisa dipakai beberapa guru); dikirim js/peringkat.js setelah latihan ditutup. */
      var u = JSON.parse(localStorage.getItem('sb-bvltmjurkgnzmwtgdaic-auth-token') || '{}').user, k = u && u.email && 'mto_lulus:' + u.email.toLowerCase();
      if (!k) return;
      var a = JSON.parse(localStorage.getItem(k) || '[]'); if (a.indexOf(id) < 0) a.push(id); localStorage.setItem(k, JSON.stringify(a));
    } catch (e) { /* abaikan */ }
  }
  function sudah(id) { try { return !!localStorage.getItem('mto_misi:guru:' + id); } catch (e) { return false; } }
  function lanjutKe(m, n, sendiri) { var s = { m: m, n: n }; if (sendiri) s.sendiri = 1; tulis(s); bukaSoal(s); }

  function hasil() {
    var J = jalan; if (!J || J.selesai) return;
    var M = misi(J.s.m), rec = T().daftar().filter(function (r) { return [].concat(M.aksi).indexOf(r.f) >= 0; }).sort(function (a, b) { return a.w - b.w; });
    if (!rec.length || (M.siap && !M.siap())) return; /* siap: misi baru dinilai setelah langkah penutupnya (mis. unduh) */
    J.selesai = true;
    var s = J.s, x = J.x, beda = periksa(s.m, x, rec), jml = SOAL[s.m].length, brk = (s.n + 1) % jml, habis = s.n + 1 >= jml;
    hentikan();
    if (beda) {
      layar('Belum sama dengan soal', [el('p', 'ct-cerita', beda), el('p', 'tur-misi-ket', 'Tidak apa-apa, ini latihan. Tidak ada data asli yang berubah.')], [
        tombol('tur-lanjut', 'Tunjukkan caranya', function () { lanjutKe(s.m, s.n); }), tombol('tur-balik', 'Coba lagi sendiri', function () { lanjutKe(s.m, s.n, 1); }), tombol('tur-lewati', 'Keluar latihan', keluar)], keluar);
      return;
    }
    if (s.sendiri) {
      tandaSelesai(s.m);
      var lain = MISI.filter(function (m) { return !sudah(m.id); })[0];
      layar('Misi selesai ✓', [el('p', 'ct-cerita', 'Anda sudah bisa: ' + M.judul + '. Cara di data asli sama persis.')], [
        lain ? tombol('tur-lanjut', 'Misi berikutnya: ' + lain.judul, function () { lanjutKe(lain.id, 0); }) : el('p', 'tur-misi-ket', 'Semua misi sudah selesai.'),
        tombol('tur-balik', 'Latihan lagi (contoh ' + (brk + 1) + ')', function () { lanjutKe(s.m, brk); }), tombol(lain ? 'tur-lewati' : 'tur-lanjut', 'Selesai, kembali ke data asli', keluar)], keluar);
      return;
    }
    layar('Benar ✓', [el('p', 'ct-cerita', (habis ? 'Anda sudah mengerjakan ' + jml + ' contoh. ' : '') + 'Sudah paham caranya?')], [
      tombol('tur-lanjut', 'Sudah, saya coba sendiri', function () { lanjutKe(s.m, brk, 1); }),
      tombol('tur-balik', habis ? 'Belum, ulangi dari contoh 1' : 'Belum, beri contoh lain (' + (s.n + 2) + ' dari ' + jml + ')', function () { lanjutKe(s.m, brk); }),
      tombol('tur-lewati', 'Keluar latihan', keluar)], keluar);
  }
  /* Enter/Go di keyboard HP akan mengirim formulir sebelum semua langkah selesai: saat dipandu cukup menutup keyboard. */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !jalan || jalan.mandiri || !/^(INPUT|SELECT)$/.test(e.target.tagName)) return;
    e.preventDefault(); e.stopPropagation(); if (e.target.tagName === 'INPUT') e.target.blur();
  }, true);
  /* Satu kali Simpan bisa mengirim beberapa hari berurutan: dinilai setelah tenang. */
  var tundaNilai = 0;
  window.addEventListener('mto:aksi', function () { clearTimeout(tundaNilai); tundaNilai = setTimeout(hasil, 800); });

  function mulai(id) { if (!T() || !misi(id)) return; T().nyalakan(); lanjutKe(id, 0); }
  function keluar() { hentikan(); tutupDialog(); tulis(null); T().akhiri(); }

  /* Halaman dimuat ulang di tengah latihan: tampilkan lagi soalnya. */
  setInterval(function () {
    if (jalan || dlgAktif || menyiapkan || !T() || !T().latihan() || !baca() || q('dialog[open]') || !(terlihat(q('#gkApp .gk-stat')) || (q('#gkApp .gk-stat') && terlihat(q('#prApp .pr-saya'))))) return;
    bukaSoal(baca());
  }, 500);

  window.MTO_CONTOH = { data: data, tanyaBug: function () { var s = baca(); return !!s && s.m === 'tanyabug'; }, mulai: mulai, aktif: function () { return !!baca() && !!T() && T().latihan(); }, tampil: function () { return !!jalan || !!dlgAktif || menyiapkan; }, daftar: MISI, jumlah: function (id) { return SOAL[id].length; } };
})();
