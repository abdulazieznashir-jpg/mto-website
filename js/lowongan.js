/* Halaman Lowongan Kerja: pilih posisi -> (khusus Pengajar) dua pertanyaan penyaring -> formulir.
 * Data dikirim lewat fungsi kirim_lamaran di Supabase (lihat supabase/lowongan-kerja.sql).
 * Semua teks dimasukkan dengan textContent, tidak ada innerHTML dari input pengguna.
 */
(function () {
  var SUPABASE_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var NOMOR_REKRUTMEN = '0857-2753-3000';

  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- Definisi kolom formulir ---------- */
  // t: text | tel | email | number | area | select ; r: wajib
  var LEVEL = ['Basic (Pemula)', 'Intermediate (Menengah)', 'Fluent (Fasih)', 'Pasif'];
  var BERSEDIA_SAVE = ['InsyaaAllah, saya bersedia', 'Saya tidak bersedia (otomatis tidak akan mendapatkan info lanjutan)'];

  // Urut abjad agar tidak mengarahkan pilihan.
  var USTADZ = ['Ustadz Abdul Somad', 'Ustadz Adi Hidayat', 'Ustadz Felix Siauw', 'Ustadz Firanda Andirja', 'Gus Baha',
    'Ustadz Hanan Attaki', 'Ustadz Khalid Basalamah', 'Ustadz Nuzul Dzikri', 'Ustadz Syafiq Riza Basalamah', 'Ustadz Yazid Jawas'];

  // Daftar kotak centang + "Lainnya" dengan kolom isian.
  function kotakPilihan(k, id) {
    var set = el('fieldset', 'low-field low-pilihan');
    set.id = id;
    set.appendChild(el('legend', null, k.n + (k.r ? ' *' : ' (opsional)')));
    function baris(teks, nilai) {
      var l = el('label'), c = el('input');
      c.type = 'checkbox'; c.value = nilai;
      l.appendChild(c); l.appendChild(el('span', null, teks));
      set.appendChild(l);
      return c;
    }
    k.o.forEach(function (o) { baris(o, o); });
    var lain = baris('Lainnya', '');
    lain.className = 'low-lain';
    var isian = el('input', 'low-lain-isi');
    isian.type = 'text'; isian.maxLength = 300; isian.placeholder = 'Tuliskan nama ustadz lainnya';
    isian.setAttribute('aria-label', 'Nama ustadz lainnya');
    isian.hidden = true;
    lain.addEventListener('change', function () { isian.hidden = !lain.checked; if (lain.checked) isian.focus(); });
    set.appendChild(isian);
    return set;
  }

  function nilaiPilihan(set) {
    var hasil = [];
    Array.prototype.forEach.call(set.querySelectorAll('input[type=checkbox]:checked'), function (c) {
      var v = c.value || set.querySelector('.low-lain-isi').value.trim();
      if (v) hasil.push(v);
    });
    return hasil.join(', ');
  }

  function kolomPengajar(formulir1) {
    var k = [
      { n: 'Nama', t: 'text', r: 1, ph: 'Nama lengkap', key: 'nama' },
      { n: 'Usia', t: 'number', r: 1, ph: 'Contoh: 27' },
      { n: 'No Handphone/WhatsApp', t: 'tel', r: 1, ph: 'Contoh: 08123456789', key: 'wa' },
      { n: 'Alamat Lengkap', t: 'area', r: 1, ph: 'Alamat lengkap Anda' },
      { n: 'Jenis Kelamin', t: 'select', r: 1, o: ['IKHWAN', 'AKHWAT'] },
      { n: 'Status', t: 'select', r: 1, o: ['Menikah', 'Belum Menikah'] },
      { n: 'Pendidikan Formal', t: 'area', r: 1, ph: 'Contoh: S1 Pendidikan Agama Islam, Universitas ..., lulus 2020' },
      { n: 'Dauroh/Pelatihan yang pernah diikuti', t: 'area', ph: 'Dauroh/pelatihan yang pernah diikuti' },
      { n: 'Pengalaman Mengajar (online/offline)', t: 'area', r: 1, ph: 'Ceritakan pengalaman mengajar Anda' },
      { n: 'Pengalaman Berorganisasi', t: 'area', ph: 'Pengalaman berorganisasi' },
      { n: 'Kesibukan Saat Ini', t: 'area', r: 1, ph: 'Pekerjaan atau kegiatan Anda saat ini' },
      { n: 'Nama akun Instagram (mohon tidak di-private selama tahap seleksi)', t: 'text', r: 1, ph: '@namaakun' },
      { n: 'Apakah akun Instagram Antum di-private?', t: 'select', r: 1, o: ['TIDAK', 'IYA, NAMUN INSYAA ALLAH SETELAH INI AKAN SAYA UBAH MENJADI PUBLIK'] },
      { n: 'Ustadz yang sering Antum simak (pilih minimal 5)', t: 'pilih', r: 1, min: 5, o: USTADZ },
      { n: 'Berikan pendapat Antum terkait hukum musik', t: 'area', r: 1, ph: 'Tuliskan pendapat Antum' },
      { n: 'Kesiapan mengajar: Weekdays [Senin-Jum\'at] / Weekends [Sabtu & Ahad]?', t: 'area', r: 1, ph: 'Sebagian weekdays, seluruh weekends, atau keduanya' },
      { n: 'Jam berapa saja yang siap dialokasikan untuk mengajar online?', t: 'area', r: 1, ph: 'Contoh: Senin-Kamis 16.00-21.00 WIB' },
      { n: 'Berapa hafalan yang sudah pernah disetorkan?', t: 'text', r: 1, ph: 'Contoh: 30 Juz' },
      { n: 'Berapa hafalan yang mutqin?', t: 'text', r: 1, ph: 'Contoh: 15 Juz' },
      { n: 'Kemampuan komunikasi (Bahasa Arab)', t: 'select', r: 1, o: LEVEL },
      { n: 'Kemampuan komunikasi (Bahasa Inggris)', t: 'select', r: 1, o: LEVEL },
      { n: 'Apa yang Antum ketahui tentang Mahkota Tahfizh Online?', t: 'area', r: 1, ph: 'Tuliskan yang Antum ketahui' },
      { n: 'Alasan ingin bekerja sama dengan Mahkota?', t: 'area', r: 1, ph: 'Isi dengan jujur dan jelas' },
      { n: 'Bahasa komunikasi yang dapat digunakan dalam mengajar selain bahasa Indonesia', t: 'select', r: 1, o: ['Bahasa Arab', 'Bahasa Inggris', 'Belum Ada'] },
      { n: 'Dari mana Antum mengetahui lowongan ini?', t: 'select', o: ['Instagram', 'TikTok', 'Facebook', 'Iklan', 'Grup WhatsApp', 'Rekomendasi teman', 'Lainnya'] },
      { n: 'Syarat mendapat info tahapan berikutnya: apakah Antum bersedia menyimpan nomor kami?', t: 'select', r: 1, o: BERSEDIA_SAVE }
    ];
    if (formulir1) {
      k.push({ n: 'Target Preferensi Usia Peserta', t: 'select', r: 1, o: [
        'Anak-anak (5 - 12 tahun)', 'Remaja (13 - 17 tahun)', 'Dewasa (18 - 25 tahun)',
        'Matang (26 tahun ke atas)', 'Semua usia, insyaaAllah saya bisa'
      ] });
    }
    return k;
  }

  var KOLOM_KOORDINATOR = [
    { n: 'Nama', t: 'text', r: 1, ph: 'Nama lengkap', key: 'nama' },
    { n: 'Usia', t: 'number', r: 1, ph: 'Contoh: 30' },
    { n: 'No Handphone/WhatsApp', t: 'tel', r: 1, ph: 'Contoh: 08123456789', key: 'wa' },
    { n: 'Email', t: 'email', r: 1, ph: 'nama@gmail.com' },
    { n: 'Domisili (kota/kabupaten)', t: 'text', r: 1, ph: 'Contoh: Sleman, DI Yogyakarta' },
    { n: 'Jenis Kelamin', t: 'select', r: 1, o: ['IKHWAN', 'AKHWAT'] },
    { n: 'Status', t: 'select', r: 1, o: ['Menikah', 'Belum Menikah'] },
    { n: 'Pendidikan Terakhir', t: 'area', r: 1, ph: 'Contoh: S1 Pendidikan Agama Islam, Universitas ...' },
    { n: 'Pengalaman mengajar Al-Qur\'an (online/offline)', t: 'area', r: 1, ph: 'Lama mengajar, program yang diajarkan, jumlah murid' },
    { n: 'Pengalaman menyeleksi, membina, atau melatih guru/pengajar', t: 'area', r: 1, ph: 'Ceritakan pengalaman Anda. Tulis "belum ada" bila belum pernah' },
    { n: 'Pengalaman koordinasi tim atau berorganisasi', t: 'area', ph: 'Pengalaman memimpin atau mengoordinasi tim' },
    { n: 'Hafalan Al-Qur\'an', t: 'text', r: 1, ph: 'Contoh: 30 Juz, mutqin 20 Juz' },
    { n: 'Kesibukan saat ini', t: 'area', r: 1, ph: 'Pekerjaan atau kegiatan Anda saat ini' },
    { n: 'Waktu yang siap dialokasikan per minggu', t: 'select', r: 1, o: ['Kurang dari 5 jam', '5 - 10 jam', '10 - 20 jam', 'Lebih dari 20 jam'] },
    { n: 'Hari dan jam yang paling siap untuk bertugas', t: 'area', r: 1, ph: 'Contoh: Senin-Jum\'at 19.00-22.00 WIB' },
    { n: 'Perangkat dan internet', t: 'select', r: 1, o: ['Laptop/komputer dan internet stabil', 'HP saja, internet stabil', 'Perangkat atau internet masih terbatas'] },
    { n: 'Kemampuan memakai Google Meet, Google Sheets/Docs, dan grup WhatsApp', t: 'select', r: 1, o: LEVEL.slice(0, 3) },
    { n: 'Nama akun Instagram (mohon tidak di-private selama tahap seleksi)', t: 'text', ph: '@namaakun' },
    { n: 'Bagaimana cara Antum menilai calon guru (kriteria dan langkah seleksi)?', t: 'area', r: 1, ph: 'Tuliskan pendapat Antum' },
    { n: 'Apa yang Antum ketahui tentang Mahkota Tahfizh Online?', t: 'area', r: 1, ph: 'Tuliskan yang Antum ketahui' },
    { n: 'Alasan ingin menjadi Koordinator Pengajar', t: 'area', r: 1, ph: 'Isi dengan jujur dan jelas' },
    { n: 'Akad kerja: freelance, dengan skema imbalan sebagaimana tertulis di atas. Apakah Antum bersedia?', t: 'select', r: 1, o: ['Bersedia', 'Ingin bertanya dulu', 'Belum bersedia'] },
    { n: 'Syarat mendapat info tahapan berikutnya: apakah Antum bersedia menyimpan nomor kami?', t: 'select', r: 1, o: BERSEDIA_SAVE }
  ];

  // h: judul bagian | t: date/file/check/... | ktp: wajib 16 digit | auto: terisi otomatis dan terkunci
  var KOLOM_DEALMAKER = [
    { h: 'Bagian A. Data Diri' },
    { n: 'Nama lengkap sesuai KTP', t: 'text', r: 1, key: 'nama' },
    { n: 'Nama panggilan', t: 'text', r: 1 },
    { n: 'Tempat dan tanggal lahir', t: 'text', r: 1, ph: 'Contoh: Sleman, 12 Mei 2000' },
    { n: 'Nomor KTP', t: 'text', r: 1, ktp: 1, ph: '16 digit angka' },
    { n: 'Alamat sesuai KTP', t: 'area', r: 1 },
    { n: 'Alamat domisili saat ini', t: 'area', r: 1 },
    { n: 'Nomor WhatsApp aktif', t: 'tel', r: 1, key: 'wa', ph: 'Contoh: 08123456789' },
    { n: 'Email', t: 'email', r: 1, ph: 'nama@gmail.com' },
    { n: 'Nama bank, nomor rekening, dan atas nama', t: 'area', r: 1, ph: 'Contoh: BSI, 1234567890, a.n. Nama Anda' },
    { n: 'Kontak darurat: nama, hubungan, dan nomor', t: 'area', r: 1, ph: 'Contoh: Ahmad, ayah, 08123456789' },

    { h: 'Bagian B. Data Magang' },
    { n: 'Tanggal mulai magang', t: 'date', r: 1, mulaiHariIni: 1 },
    { n: 'Dari mana Anda mengetahui lowongan ini?', t: 'select', r: 1, o: ['Instagram', 'TikTok', 'Facebook', 'Rekomendasi teman', 'Lainnya'] },
    { n: 'Apakah Anda memiliki pengalaman di bidang penjualan, marketing, atau customer service?', t: 'select', r: 1, o: ['Ya', 'Tidak'] },
    { n: 'Jika ya, jelaskan pengalaman tersebut', t: 'area', ph: 'Kosongkan jika tidak ada' },
    { n: 'Apakah Anda bersedia bekerja pada jam 21.00 sampai 21.30 sebagai batas harian?', t: 'select', r: 1, o: ['Ya', 'Tidak'] },
    { n: 'Apakah Anda bisa memantau WhatsApp pada pagi, siang, sore, dan malam hari?', t: 'select', r: 1, o: ['Ya', 'Tidak'] },

    { h: 'Bagian C. Berkas (PDF, JPG, atau PNG, maksimal 5 MB per berkas)' },
    { n: 'Upload CV terbaru', t: 'file', r: 1 },
    { n: 'Upload salinan sertifikat hafalan Al-Qur\'an atau ijazah terakhir', t: 'file', r: 1 },
    { n: 'Upload dokumen pendukung lain, misalnya sertifikat pelatihan', t: 'file' },

    { h: 'Bagian D. Pernyataan Persetujuan (semua wajib dicentang)' },
    { n: 'Saya telah membaca seluruh isi Perjanjian Magang Deal Maker dan memahaminya.', t: 'check', r: 1 },
    { n: 'Saya bersedia mempelajari modul Mahkota dan Deal Maker, SOP Sales dan Closing, serta KPI Deal Maker setiap hari.', t: 'check', r: 1 },
    { n: 'Saya bersedia memantau WhatsApp, melakukan follow-up lead, dan mengunggah transkrip chat setiap shift.', t: 'check', r: 1 },
    { n: 'Saya bersedia mengisi logbook transkrip dan mengikuti latihan kuis simulasi sesuai ketentuan MTO.', t: 'check', r: 1 },
    { n: 'Saya memahami target magang sebesar Rp17.000.000 per bulan. Magang selesai dan lanjut ke tahap Trial jika mencapai Rp8.500.000. Jika mencapai Rp17.000.000 selama magang, saya langsung menjadi Deal Maker tetap.', t: 'check', r: 1 },
    { n: 'Saya memahami bahwa magang berlangsung paling lama 1 bulan, dan kompensasinya mengikuti ketentuan tertulis yang diberikan MTO.', t: 'check', r: 1 },
    { n: 'Saya akan menjaga kerahasiaan data peserta, calon peserta, nomor WhatsApp bisnis, dan informasi bisnis MTO.', t: 'check', r: 1 },
    { n: 'Saya memahami bahwa data pribadi saya, termasuk KTP, hanya digunakan untuk keperluan perjanjian dan administrasi.', t: 'check', r: 1 },
    { n: 'Data yang saya isi adalah benar. Data palsu dapat menjadi alasan dihentikannya magang.', t: 'check', r: 1 },
    { n: 'Saya memahami bahwa Trial hanya dapat dimulai setelah magang selesai dan interview HRD serta founder dilaksanakan.', t: 'check', r: 1 },

    { h: 'Bagian E. Persetujuan' },
    { n: 'Ketik kalimat berikut untuk menyetujui: "Saya menyetujui"', t: 'text', r: 1, setuju: 'Saya menyetujui' },
    { n: 'Tanggal persetujuan', t: 'date', r: 1, auto: 1 }
  ];

  /* ---------- Isi tiap tampilan ---------- */
  var INTRO_PENGAJAR = [
    'Kami menyeleksi pengajar dengan ketat, karena setiap peserta berhak mendapat bimbingan yang sungguh-sungguh. Tidak semua pelamar akan lolos seleksi.',
    'Sebelum mengisi formulir, pastikan Anda siap mengikuti SOP pengajar Mahkota, termasuk hadir minimal 15 menit sebelum kelas pertama, ketentuan penampilan, dan komitmen pada periode kontrak yang disepakati.'
  ];

  var CATATAN = [
    'Agar informasi seleksi dari kami tidak terlewat, mohon simpan nomor ' + NOMOR_REKRUTMEN + ' dengan nama "Rekrutmen Mahkota Tahfizh Online". Ini agar pesan kami tidak masuk spam atau terblokir WhatsApp.',
    'Kandidat yang lolos ke tahap berikutnya akan kami hubungi langsung lewat nomor tersebut.',
    'Jika dalam 7 hari setelah mendaftar belum ada kabar dari kami, mohon maaf Anda dinyatakan belum lolos untuk saat ini.'
  ];

  /* Formulir Tahap 2 Pengajar: hanya bisa dibuka dari Cek Status oleh pelamar berstatus Tahap 2.
     Berkas tidak diunggah di sini, tetapi dikirim ke admin rekrutmen lewat WhatsApp. */
  var WA_REKRUTMEN = '6285727533000';
  var BERKAS_TAHAP2 = [
    'CV terbaru',
    'Sertifikat hafalan Al-Qur\'an atau transkrip nilai ijazah terakhir',
    'Audio bacaan Al-Qur\'an Surat Maryam ayat 1-10',
    'Audio penjelasan cara membaca dan hukum tajwid Surat Maryam ayat 1-5 (anggap seperti sedang mengajar)',
    'Opsional: sertifikat sanad Al-Qur\'an, sanad matan, bahasa Arab, bahasa Inggris, prestasi/dauroh/pelatihan'
  ];
  var KOLOM_TAHAP2 = [
    { n: 'Nama', t: 'text', r: 1, key: 'nama', ph: 'Nama lengkap' },
    { n: 'No Handphone/WhatsApp', t: 'tel', r: 1, key: 'wa', kunci: 1 },
    { n: 'Email', t: 'email', r: 1, ph: 'nama@email.com' },
    { n: 'Tempat, tanggal lahir', t: 'text', r: 1, ph: 'Contoh: Yogyakarta, 12 Maret 1998' },
    { n: 'Domisili', t: 'text', r: 1, ph: 'Kota/kabupaten tempat tinggal saat ini' },
    { n: 'Kesiapan jadwal mengajar', t: 'select', r: 1, ket: 'Jadwal KBM peserta MTO: Senin-Jum\'at (Weekday) atau Sabtu & Ahad (Weekend), dengan jam yang sama setiap pertemuan.',
      o: ['Siap Weekday (Senin-Jum\'at)', 'Siap Weekend (Sabtu & Ahad)', 'Siap keduanya', 'Belum bisa jam yang sama setiap pertemuan'] },
    { n: 'Detail waktu yang siap digunakan untuk mengajar', t: 'area', r: 1, ph: 'Contoh: Weekday 16.00-20.00 WIB, Weekend 08.00-11.00 WIB' },
    { n: 'Target preferensi usia peserta', t: 'select', r: 1, o: [
      'Anak-anak (5 - 12 tahun)', 'Remaja (13 - 17 tahun)', 'Dewasa (18 - 25 tahun)',
      'Matang (26 tahun ke atas)', 'Semua usia, insyaaAllah saya bisa'
    ] },
    { n: 'Kisaran mukafaah per bulan yang diharapkan', t: 'text', r: 1, ph: 'Sesuai waktu dan kemampuan yang Anda berikan' },
    { t: 'berkas' },
    { n: 'Saya akan mengirim berkas dan rekaman di atas ke admin rekrutmen lewat WhatsApp.', t: 'check', r: 1 }
  ];

  var FORM = {
    pengajar_tahap2: {
      judul: 'Formulir Tahap 2 Pengajar', kolom: KOLOM_TAHAP2, tahap2: 1, tombol: 'Kirim Formulir Tahap 2',
      intro: ['Barakallahu fiikum. Alhamdulillah, Antum lolos seleksi Tahap 1. Silakan lengkapi formulir Tahap 2 berikut.'],
      catatan: ['Berkas dan rekaman audio tidak diunggah di sini. Kirimkan ke admin rekrutmen lewat WhatsApp ' + NOMOR_REKRUTMEN + ' dengan tombol yang tersedia di formulir.']
    },
    pengajar_1: { judul: 'Formulir Pendaftaran Pengajar', kolom: kolomPengajar(true), catatan: CATATAN, intro: INTRO_PENGAJAR },
    pengajar_2: { judul: 'Formulir Pendaftaran Pengajar', kolom: kolomPengajar(false), catatan: CATATAN },
    koordinator: {
      judul: 'Formulir Koordinator Pengajar',
      kolom: KOLOM_KOORDINATOR,
      intro: [
        'Tugas Koordinator Pengajar:',
        '• Menyeleksi calon guru baru.',
        '• Mengedukasi guru yang sudah diterima agar siap mengajar sesuai standar Mahkota.',
        '• Memastikan proses pembelajaran berjalan dengan baik.',
        'Akad kerja: freelance. Skema imbalan:',
        '• Rapat: Rp100.000 per rapat, 2 kali sebulan (tetap).',
        '• Rekrutmen: Rp20.000 per pengajar yang lolos seleksi, tanpa batas jumlah.',
        '• Target minimal: 15 pengajar yang lolos seleksi per bulan. Jika kurang dari 15, imbalan rekrutmen dikurangi sesuai kekurangannya.',
        '• Bonus: Rp50.000 sekali seumur pengajar, jika dalam 3 bulan sejak pengajar mulai mengajar, pengajar yang Anda rekrut mendapat 5 atau lebih pendaftar ulang (repeat order). Jika lebih dari 3 bulan, bonus tidak dihitung.',
        '• Pembayaran setiap tanggal 13.'
      ],
      catatan: CATATAN
    },
    deal_maker: {
      judul: 'Formulir Kesepakatan Magang Deal Maker',
      kolom: KOLOM_DEALMAKER,
      intro: ['Mahkota Tahfidz Online (MTO). Ini adalah Tahap 1 dari 3: Perjanjian Magang.'],
      catatan: ['Isi formulir dengan data yang benar. Dengan mengirimkan formulir, Anda menyatakan telah membaca dan menyetujui seluruh pernyataan di Bagian D dan persetujuan di Bagian E.',
        'Data pribadi Anda, termasuk KTP, hanya dapat dilihat oleh Owner dan hanya dipakai untuk keperluan perjanjian dan administrasi.'],
      folder: 'deal_maker'
    }
  };

  // ringkas = kalimat pembuka (selalu tampil); isi = rincian yang dibuka lewat tombol "buka".
  // Teks diambil apa adanya dari versi sebelumnya; hanya dipecah, tidak diubah.
  var Q1 = {
    judul: 'Pertanyaan 1 dari 2',
    tanya: 'Manakah yang menurut Anda lebih tepat terkait hukum musik?',
    opsi: [
      {
        kepala: 'Musik itu mubah atau diperbolehkan',
        ringkas: 'Musik mubah (boleh) selama tidak bertentangan dengan hukum syara\'.',
        buka: 'Lihat penjelasan',
        isi: ['Hukumnya bisa berubah menjadi haram bila ada faktor eksternal yang membawa keburukan, misalnya:',
          '• Musik yang merangsang birahi atau syahwat',
          '• Musik dengan lirik yang mengandung kemungkaran',
          '• Musik yang disertai hal buruk seperti mabuk-mabukan',
          '• Musik yang mendorong kepada perbuatan maksiat',
          'Musik bisa menjadi sunnah jika mendorong kepada kebaikan, dan bisa menjadi media dakwah untuk meningkatkan keimanan dan kebajikan.'],
        jawab: 'Musik itu mubah / diperbolehkan', ke: 'pengajar_2'
      },
      {
        kepala: 'Musik itu haram',
        ringkas: 'Jumhur (mayoritas) ulama berpendapat musik haram berdasarkan dalil-dalil tertentu.',
        buka: 'Lihat dalil',
        isi: ['• Dalil Al-Qur\'an: surah Luqman ayat 6 tentang "lahw al-hadith" (perkataan yang melalaikan), yang oleh sebagian ulama ditafsirkan sebagai larangan terhadap musik.',
          '• Hadis: Nabi Muhammad shallallahu \'alaihi wa sallam bersabda, "Akan ada dari umatku suatu kaum yang menghalalkan zina, sutra, khamr, dan alat musik." (HR. Bukhari). Ulama yang melarang musik menafsirkan "alat musik" di sini sebagai larangan.'],
        jawab: 'Musik itu haram', ke: 'q2'
      }
    ]
  };

  var Q2 = {
    judul: 'Pertanyaan 2 dari 2',
    tanya: 'Manakah yang menurut Anda lebih tepat dalam mengambil ilmu agama?',
    opsi: [
      {
        kepala: 'Mengambil ilmu dari semua ustadz',
        ringkas: 'Mengambil ilmu agama dari semua ustadz dengan kaidah "ambil yang baik, buang yang buruk": menerapkan yang baik dan meninggalkan ajaran yang buruk.',
        jawab: 'Mengambil ilmu agama dari semua ustadz (ambil baiknya, buang buruknya)', ke: 'pengajar_2'
      },
      {
        kepala: 'Selektif dalam memilih guru',
        ringkas: 'Selektif dalam memilih guru, yaitu hanya mengambil ilmu dari ustadz yang membawakan dalil dari Al-Qur\'an dan As-Sunnah sesuai pemahaman para salafus shalih.',
        jawab: 'Selektif dalam memilih guru (dalil Al-Qur\'an dan As-Sunnah sesuai pemahaman salafus shalih)', ke: 'pengajar_1'
      }
    ]
  };

  /* ---------- Navigasi antar tampilan ---------- */
  var tampilan = ['viewPilih', 'viewQuiz', 'viewForm', 'viewSukses', 'viewStatus'];
  var riwayat = [];      // tumpukan fungsi penggambar tampilan, untuk tombol Kembali
  var sekarang = null;
  var jawabanPenyaring = {};
  var jenisAktif = null;

  function tampil(id) {
    tampilan.forEach(function (v) { $(v).hidden = v !== id; });
    $('lowBack').hidden = id === 'viewPilih' || id === 'viewSukses';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Pindah ke tampilan baru; tampilan sebelumnya disimpan agar bisa kembali.
  function pindah(gambar, lompatan) {
    if (sekarang && !lompatan) riwayat.push(sekarang);
    sekarang = gambar;
    gambar();
  }

  function kembali() {
    var s = riwayat.pop();
    if (!s) s = gambarPilih;
    sekarang = s;
    s();
  }

  function gambarPilih() { jawabanPenyaring = {}; tampil('viewPilih'); }

  /* ---------- Pertanyaan penyaring ---------- */
  // Kartu pilihan: seluruh kartu bisa diketuk, satu tombol "Lanjut" di bawah.
  var IKON_CEKLIS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var IKON_PANAH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  function tampilQuiz(q) {
    var box = $('viewQuiz');
    box.textContent = '';
    var nomor = q === Q2 ? 2 : 1;

    var langkah = el('div', 'low-langkah low-langkah-kuis');
    langkah.setAttribute('role', 'progressbar');
    langkah.setAttribute('aria-valuemin', '1');
    langkah.setAttribute('aria-valuemax', '2');
    langkah.setAttribute('aria-valuenow', String(nomor));
    langkah.setAttribute('aria-label', q.judul);
    var isiBar = el('div', 'low-langkah-isi');
    [1, 2].forEach(function (n) { isiBar.appendChild(el('i', n <= nomor ? 'aktif' : '')); });
    langkah.appendChild(isiBar);
    box.appendChild(langkah);

    box.appendChild(el('div', 'eyebrow', q.judul));
    var judulId = 'kuisTanya' + nomor;
    var h2 = el('h2', 'low-h2', q.tanya);
    h2.id = judulId;
    box.appendChild(h2);

    var grup = el('div', 'low-opsi-grup');
    grup.setAttribute('role', 'radiogroup');
    grup.setAttribute('aria-labelledby', judulId);
    box.appendChild(grup);

    var lanjut = el('button', 'btn btn-primary btn-lg', 'Lanjut');
    lanjut.type = 'button';
    lanjut.disabled = true;
    var pilihan = null;
    var sebelumnya = jawabanPenyaring[q.tanya];

    function pilih(o, kartu) {
      pilihan = o;
      Array.prototype.forEach.call(grup.children, function (k) { k.classList.toggle('terpilih', k === kartu); });
      lanjut.disabled = false;
    }

    q.opsi.forEach(function (o, i) {
      var kartu = el('label', 'low-opsi');
      var radio = el('input');
      radio.type = 'radio'; radio.name = 'kuis' + nomor; radio.value = String(i);
      radio.className = 'low-opsi-radio';
      kartu.appendChild(radio);
      kartu.appendChild(el('span', 'low-opsi-tanda')).innerHTML = IKON_CEKLIS; // ikon tetap (konstanta), bukan input pengguna

      var badan = el('div', 'low-opsi-badan');
      badan.appendChild(el('h3', null, o.kepala));
      badan.appendChild(el('p', 'low-opsi-ringkas', o.ringkas));

      if (o.isi && o.isi.length) {
        var panel = el('div', 'low-opsi-rinci');
        panel.id = 'rinci' + nomor + '_' + i;
        panel.hidden = true;
        o.isi.forEach(function (p) { panel.appendChild(el('p', null, p)); });
        var tombol = el('button', 'low-opsi-buka');
        tombol.type = 'button';
        tombol.setAttribute('aria-expanded', 'false');
        tombol.setAttribute('aria-controls', panel.id);
        var tulisan = el('span', null, o.buka || 'Lihat selengkapnya');
        tombol.appendChild(tulisan);
        tombol.insertAdjacentHTML('beforeend', IKON_PANAH);
        tombol.addEventListener('click', function () {
          var buka = panel.hidden;
          panel.hidden = !buka;
          tombol.setAttribute('aria-expanded', String(buka));
          tombol.classList.toggle('terbuka', buka);
          tulisan.textContent = buka ? 'Sembunyikan' : (o.buka || 'Lihat selengkapnya');
        });
        badan.appendChild(tombol);
        badan.appendChild(panel);
      }
      kartu.appendChild(badan);
      radio.addEventListener('change', function () { if (radio.checked) pilih(o, kartu); });
      grup.appendChild(kartu);
      if (sebelumnya && sebelumnya === o.jawab) { radio.checked = true; pilih(o, kartu); }
    });

    var bar = el('div', 'low-lanjut');
    bar.appendChild(lanjut);
    box.appendChild(bar);

    lanjut.addEventListener('click', function () {
      if (!pilihan) return;
      var o = pilihan;
      jawabanPenyaring[q.tanya] = o.jawab;
      if (q === Q1 && o.ke !== 'q2') delete jawabanPenyaring[Q2.tanya]; // jangan bawa jawaban Q2 lama
      if (o.ke === 'q2') pindah(function () { tampilQuiz(Q2); tampil('viewQuiz'); });
      else pindah(function () { bukaForm(o.ke); });
    });
  }

  /* ---------- Formulir ---------- */
  function bukaForm(jenis) {
    jenisAktif = jenis;
    var f = FORM[jenis];
    var box = $('viewForm');
    box.textContent = '';
    box.appendChild(el('div', 'eyebrow', 'Lowongan Kerja'));
    box.appendChild(el('h2', 'low-h2', f.judul));
    if (f.intro) {
      var intro = el('div', 'low-intro');
      f.intro.forEach(function (p) { intro.appendChild(el('p', null, p)); });
      box.appendChild(intro);
    }
    var cat = el('div', 'low-catatan');
    cat.appendChild(el('strong', null, f.tahap2 ? 'Catatan' : 'Catatan sebelum mendaftar'));
    f.catatan.forEach(function (p) { cat.appendChild(el('p', null, p)); });
    box.appendChild(cat);

    var bagianList = f.kolom.filter(function (k) { return k.h; });
    var form = el('form', 'low-form');
    if (bagianList.length > 1) {
      var langkah = el('div', 'low-langkah');
      var isi = el('div', 'low-langkah-isi');
      bagianList.forEach(function () { isi.appendChild(el('i')); });
      var teks = el('div', 'low-langkah-teks', '');
      langkah.appendChild(isi); langkah.appendChild(teks);
      box.appendChild(langkah);
      var nama = bagianList.map(function (k) { return k.h.replace(/^Bagian \w\.\s*/, '').replace(/\s*\(.*\)$/, ''); });
      var tampilLangkah = function (i) {
        Array.prototype.forEach.call(isi.children, function (c, j) { c.className = j <= i ? 'aktif' : ''; });
        teks.textContent = 'Bagian ' + (i + 1) + ' dari ' + bagianList.length + ': ' + nama[i];
      };
      tampilLangkah(0);
      form.addEventListener('focusin', function (e) {
        var kolom = e.target.closest ? e.target.closest('.low-field, .low-check') : null;
        if (!kolom) return;
        var kids = Array.prototype.slice.call(form.children), pos = kids.indexOf(kolom), idx = -1;
        for (var i = 0; i <= pos; i++) {
          if (kids[i].classList && kids[i].classList.contains('low-bagian')) idx = kids[i].getAttribute('data-no').charCodeAt(0) - 65;
        }
        if (idx >= 0 && idx < bagianList.length) tampilLangkah(idx);
      });
    }
    form.noValidate = false;
    f.kolom.forEach(function (k, i) {
      if (k.t === 'berkas') { form.appendChild(kotakBerkas(form)); return; }
      if (k.h) {
        var huruf = (k.h.match(/Bagian (\w)\./) || [, ''])[1];
        var judulBagian = k.h.replace(/^Bagian \w\.\s*/, '').replace(/\s*\(.*\)$/, '');
        var hb = el('h3', 'low-bagian', judulBagian);
        hb.setAttribute('data-no', huruf);
        hb.id = 'bagian' + huruf;
        form.appendChild(hb);
        return;
      }
      var id = 'f' + i;
      if (k.t === 'pilih') { form.appendChild(kotakPilihan(k, id)); return; }
      var wrap = el('div', k.t === 'check' ? 'low-field low-check' : 'low-field');
      var inp;
      if (k.t === 'check') {
        inp = el('input'); inp.type = 'checkbox'; inp.value = 'Ya, setuju';
        inp.id = id; inp.name = id; inp.required = !!k.r;
        var lc = el('label', null, k.n); lc.setAttribute('for', id);
        wrap.appendChild(inp); wrap.appendChild(lc);
        form.appendChild(wrap);
        return;
      }
      var lab = el('label', null, k.n + (k.r ? ' *' : ' (opsional)'));
      lab.setAttribute('for', id);
      wrap.appendChild(lab);
      if (k.t === 'area') { inp = el('textarea'); inp.rows = 4; inp.maxLength = 2000; }
      else if (k.t === 'select') {
        inp = el('select');
        var p0 = el('option', null, '-- Pilih --'); p0.value = ''; inp.appendChild(p0);
        k.o.forEach(function (o) { var op = el('option', null, o); op.value = o; inp.appendChild(op); });
      } else if (k.t === 'file') {
        inp = el('input'); inp.type = 'file'; inp.accept = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
      } else if (k.t === 'date') {
        inp = el('input'); inp.type = 'date';
        var hariIni = new Date(); hariIni = new Date(hariIni.getTime() - hariIni.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
        if (k.auto) { inp.value = hariIni; inp.readOnly = true; }
        if (k.mulaiHariIni) inp.min = hariIni;
      } else {
        inp = el('input'); inp.type = k.t; inp.maxLength = k.ktp ? 16 : 300;
        if (k.t === 'number') { inp.min = 10; inp.max = 100; inp.inputMode = 'numeric'; }
        if (k.t === 'tel') inp.inputMode = 'tel';
        if (k.ktp) { inp.inputMode = 'numeric'; inp.pattern = '[0-9]{16}'; inp.title = 'Nomor KTP 16 digit angka'; }
      }
      inp.id = id; inp.name = id; inp.required = !!k.r;
      if (k.ph && k.t !== 'select') inp.placeholder = k.ph;
      if (k.kunci && isiAwal[k.key]) { inp.value = isiAwal[k.key]; inp.readOnly = true; }
      if (k.ket) wrap.appendChild(el('p', 'low-ket', k.ket));
      wrap.appendChild(inp);
      form.appendChild(wrap);
    });
    // Jebakan bot: tersembunyi bagi manusia
    var hp = el('input'); hp.type = 'text'; hp.name = 'situs'; hp.tabIndex = -1; hp.autocomplete = 'off';
    hp.className = 'low-hp'; hp.setAttribute('aria-hidden', 'true');
    form.appendChild(hp);

    var pesan = el('div', 'low-pesan'); pesan.id = 'lowPesan'; pesan.setAttribute('role', 'alert');
    form.appendChild(pesan);
    var kirimBtn = el('button', 'btn btn-primary btn-lg', f.tombol || 'Kirim Lamaran');
    kirimBtn.type = 'submit'; kirimBtn.id = 'lowKirim';
    form.appendChild(kirimBtn);
    form.addEventListener('submit', function (e) { e.preventDefault(); kirim(form, f); });
    box.appendChild(form);
    tampil('viewForm');
  }

  function setPesan(teks, buruk) {
    var p = $('lowPesan');
    if (!p) return;
    p.textContent = teks || '';
    p.className = 'low-pesan' + (teks ? (buruk ? ' bad' : ' ok') : '');
  }

  var sb = null;
  function muatSupabase(cb, gagal) {
    if (sb) return cb(sb);
    if (window.supabase && window.supabase.createClient) {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      return cb(sb);
    }
    var s = document.createElement('script');
    s.src = SUPABASE_JS;
    s.onload = function () { sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY); cb(sb); };
    s.onerror = gagal;
    document.head.appendChild(s);
  }

  var BATAS_BERKAS = 5 * 1024 * 1024;

  function kirim(form, f) {
    setPesan('');
    if (form.situs.value) return; // bot
    var data = {}, nama = '', wa = '', waIdx = -1, berkas = [];
    for (var i = 0; i < f.kolom.length; i++) {
      var k = f.kolom[i];
      if (k.h || k.t === 'berkas') continue;
      var inp = form['f' + i];
      if (k.t === 'pilih') {
        var set = form.querySelector('#f' + i), lain = set.querySelector('.low-lain');
        var isiLain = set.querySelector('.low-lain-isi');
        if (lain.checked && !isiLain.value.trim()) { setPesan('Tuliskan nama ustadz pada isian "Lainnya".', true); isiLain.focus(); return; }
        data[k.n] = nilaiPilihan(set);
        if (set.querySelectorAll('input[type=checkbox]:checked').length < k.min) { setPesan('Centang minimal ' + k.min + ' ustadz.', true); set.querySelector('input').focus(); return; }
        continue;
      }
      if (k.t === 'file') {
        var fl = inp.files && inp.files[0];
        if (fl) {
          if (fl.size > BATAS_BERKAS) { setPesan('Berkas "' + k.n + '" lebih dari 5 MB.', true); inp.focus(); return; }
          if (!/\.(pdf|jpe?g|png)$/i.test(fl.name)) { setPesan('Berkas "' + k.n + '" harus PDF, JPG, atau PNG.', true); inp.focus(); return; }
          berkas.push({ k: k, file: fl });
        }
        continue;
      }
      var v = k.t === 'check' ? (inp.checked ? inp.value : '') : (inp.value || '').trim();
      if (k.ktp && !/^\d{16}$/.test(v)) { setPesan('Nomor KTP harus 16 digit angka.', true); inp.focus(); return; }
      if (k.setuju && v.toLowerCase() !== k.setuju.toLowerCase()) { setPesan('Ketik persis: "' + k.setuju + '".', true); inp.focus(); return; }
      data[k.n] = k.setuju ? k.setuju : v;
      if (k.key === 'nama') nama = v;
      if (k.key === 'wa') { wa = v; waIdx = i; }
    }
    var digit = wa.replace(/\D/g, '');
    if (digit.length < 9 || digit.length > 15) { setPesan('Nomor WhatsApp belum valid.', true); form['f' + waIdx].focus(); return; }
    Object.keys(jawabanPenyaring).forEach(function (q) { data['Penyaring: ' + q] = jawabanPenyaring[q]; });
    var btn = $('lowKirim');
    btn.disabled = true; btn.textContent = 'Mengirim...';
    function selesai() { btn.disabled = false; btn.textContent = f.tombol || 'Kirim Lamaran'; }
    function gagalUmum() { selesai(); setPesan('Lamaran belum terkirim. Mohon periksa isian dan koneksi, lalu coba lagi.', true); }

    function kirimData(c) {
      if (f.tahap2) {
        c.rpc('kirim_tahap2', { p_wa: digit, p_nama: nama, p_data: data }).then(function (r) {
          if (r.error) {
            selesai();
            setPesan(r.error.message && r.error.message.indexOf('Tahap 2') >= 0 ? r.error.message : 'Formulir belum terkirim. Mohon periksa isian dan coba lagi.', true);
            return;
          }
          suksesTahap2(nama);
        }, gagalUmum);
        return;
      }
      c.rpc('kirim_lamaran', { p_jenis: jenisAktif, p_nama: nama, p_wa: digit, p_data: data }).then(function (r) {
        if (r.error) {
          selesai();
          setPesan(r.error.message && r.error.message.indexOf('sudah kami terima') >= 0 ? r.error.message : 'Lamaran belum terkirim. Mohon periksa isian dan coba lagi.', true);
          return;
        }
        $('suksesNama').textContent = nama;
        // Pixel guru (PENGAJAR TAHSIN ONLINE): lamaran Tahap 1 terkirim = Purchase, sama seperti alur orderonline lama.
        try {
          if (window.fbq) {
            var posisi = jenisAktif === 'koordinator' ? 'Koordinator Pengajar' : (jenisAktif === 'deal_maker' ? 'Deal Maker' : 'Pengajar');
            window.fbq('track', 'Purchase', { value: 0, currency: 'IDR', content_name: 'Lamaran ' + posisi, content_category: 'Rekrutmen' });
            window.fbq('track', 'SubmitApplication', { content_name: 'Lamaran ' + posisi });
          }
        } catch (e) { /* pixel tidak boleh mengganggu lamaran */ }
        riwayat = [];
        sekarang = gambarPilih;
        tampil('viewSukses');
      }, gagalUmum);
    }

    muatSupabase(function (c) {
      if (!berkas.length) return kirimData(c);
      // Unggah berkas ke penyimpanan tertutup, lalu simpan jalurnya di data lamaran.
      var folder = f.folder || jenisAktif;
      var token = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
      var antre = berkas.slice();
      (function lanjut() {
        var b = antre.shift();
        if (!b) return kirimData(c);
        var ekstensi = (b.file.name.match(/\.(pdf|jpe?g|png)$/i) || ['', 'bin'])[1].toLowerCase();
        var jalur = folder + '/' + token + '/' + (berkas.length - antre.length) + '.' + ekstensi;
        c.storage.from('lamaran').upload(jalur, b.file, { contentType: b.file.type || undefined, upsert: false }).then(function (r) {
          if (r.error) { selesai(); setPesan('Berkas "' + b.k.n + '" gagal diunggah. Coba lagi atau gunakan berkas lain.', true); return; }
          data[b.k.n] = jalur;
          lanjut();
        }, gagalUmum);
      })();
    }, function () { selesai(); setPesan('Tidak dapat terhubung. Periksa koneksi Anda lalu coba lagi.', true); });
  }

  var isiAwal = {};

  function pesanWaBerkas(form) {
    var kol = form ? form.querySelector('input[type=text]') : null;
    var nama = ((kol && kol.value) || isiAwal.nama || '').trim();
    return 'Assalamu\'alaikum, saya ' + (nama || '...') + ', pelamar Pengajar yang lolos ke Tahap 2. Berikut saya kirimkan berkas Tahap 2:\n' +
      BERKAS_TAHAP2.map(function (b, i) { return (i + 1) + '. ' + b; }).join('\n');
  }
  function kotakBerkas(form) {
    var box = el('div', 'low-berkas');
    box.appendChild(el('strong', null, 'Berkas yang dikirim lewat WhatsApp'));
    var ol = el('ol');
    BERKAS_TAHAP2.forEach(function (b) { ol.appendChild(el('li', null, b)); });
    box.appendChild(ol);
    box.appendChild(el('p', null, 'Kirim ke admin rekrutmen: ' + NOMOR_REKRUTMEN + '. Cantumkan nama lengkap Anda.'));
    var a = el('a', 'btn btn-secondary low-berkas-wa', 'Kirim berkas via WhatsApp');
    a.href = 'https://wa.me/' + WA_REKRUTMEN + '?text=' + encodeURIComponent(pesanWaBerkas(form));
    a.target = '_blank'; a.rel = 'noopener';
    a.addEventListener('click', function () { a.href = 'https://wa.me/' + WA_REKRUTMEN + '?text=' + encodeURIComponent(pesanWaBerkas(form)); });
    box.appendChild(a);
    return box;
  }
  function suksesTahap2(nama) {
    var box = $('viewForm'); box.textContent = '';
    var s = el('div', 'low-sukses');
    s.appendChild(el('div', 'eyebrow', 'Formulir Tahap 2 terkirim'));
    s.appendChild(el('h2', 'low-h2', 'Jazakumullah khairan, ' + nama));
    s.appendChild(el('p', null, 'Formulir Tahap 2 Anda sudah kami terima. Jangan lupa kirim berkas dan rekaman audio ke admin rekrutmen lewat WhatsApp ' + NOMOR_REKRUTMEN + '.'));
    var a = el('a', 'btn btn-primary', 'Kirim berkas via WhatsApp');
    isiAwal.nama = nama;
    a.href = 'https://wa.me/' + WA_REKRUTMEN + '?text=' + encodeURIComponent(pesanWaBerkas());
    a.target = '_blank'; a.rel = 'noopener';
    s.appendChild(a);
    box.appendChild(s);
    riwayat = []; sekarang = gambarPilih;
    tampil('viewForm');
  }

  /* Kartu hasil cek status: sapaan, tahapan seleksi, dan pesan sesuai status. */
  function kartuStatus(x, wa) {
    var L = x.jk === 'L', P = x.jk === 'P';
    var sapa = (L ? 'Ustadz ' : P ? 'Ustadzah ' : '') + (x.nama_depan || '');
    var barakallah = 'Barakallahu ' + (L ? 'fiik' : P ? 'fiiki' : 'fiikum');
    var jazak = (L ? 'Jazakallahu' : P ? 'Jazakillahu' : 'Jazakumullahu') + ' khairan';
    var pengajar = x.posisi === 'Pengajar';
    var tglTeks = function (d) { return new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); };

    var judul, isi = [], tombol = null, tombolKedua = null;
    if (x.status === 'tahap2' && pengajar && x.tahap2_terisi) {
      judul = jazak + ', ' + sapa + '.';
      isi.push('Formulir Tahap 2 Antum sudah kami terima' + (x.tahap2_at ? ' pada ' + tglTeks(x.tahap2_at) : '') + '. Tim kami sedang menilai berkas dan rekaman Antum. Pastikan berkas sudah dikirim ke admin rekrutmen.');
      tombol = ['Kirim berkas via WhatsApp', 'wa'];
      tombolKedua = ['Perbarui formulir', 'form'];
    } else if (x.status === 'tahap2') {
      judul = barakallah + ', ' + sapa + '.';
      isi.push(pengajar
        ? 'Alhamdulillah, Antum lolos seleksi Tahap 1 dan berhak melanjutkan ke Tahap 2. Silakan lengkapi formulir berikut.'
        : 'Alhamdulillah, Antum lolos seleksi Tahap 1. Langkah berikutnya akan disampaikan admin lewat WhatsApp.');
      if (pengajar) tombol = ['Lanjutkan ke Tahap 2', 'form'];
    } else if (x.status === 'interview') {
      judul = barakallah + ', ' + sapa + '.';
      isi.push('Alhamdulillah, Antum lolos ke tahap berikutnya. Jadwal dan langkahnya akan dikirim admin lewat WhatsApp.');
    } else if (x.status === 'diterima') {
      judul = barakallah + ', ' + sapa + '.';
      isi.push('Ahlan wa sahlan di keluarga Mahkota Tahfizh Online. Admin akan menghubungi Antum untuk ' + (pengajar ? 'pembekalan pengajar.' : 'langkah selanjutnya.'));
    } else if (x.status === 'tidak_lolos') {
      judul = jazak + ', ' + sapa + '.';
      isi.push('Terima kasih atas kesediaan Antum mendaftar. Qadarullah, untuk periode ini Antum belum lolos seleksi. Semoga Allah memudahkan langkah Antum berikutnya.');
    } else {
      judul = sapa + ', lamaran Antum sedang kami tinjau.';
      isi.push('Insya Allah kabar selanjutnya kami sampaikan lewat WhatsApp. Mohon simpan nomor admin kami (' + NOMOR_REKRUTMEN + ') agar pesan dapat diterima.');
    }

    var k = el('div', 'low-hasil-kartu low-status-' + x.status);
    k.appendChild(el('div', 'low-status-posisi', (pengajar ? 'Pengajar Al-Qur\'an' : x.posisi) + (x.tanggal ? ' · mendaftar ' + tglTeks(x.tanggal) : '')));

    if (pengajar && x.status !== 'tidak_lolos') {
      var urut = ['Tahap 1: Formulir', 'Tahap 2: Berkas & Rekaman', 'Wawancara', 'Diterima'];
      var posisi = { diproses: 0, dicek: 0, tahap2: 1, interview: 2, diterima: 4 }[x.status];
      if (posisi == null) posisi = 0;
      if (x.status === 'tahap2' && x.tahap2_terisi) posisi = 1.5;
      var ol = el('ol', 'low-tahapan');
      urut.forEach(function (n, i) {
        var st = i < posisi ? 'selesai' : (i === Math.floor(posisi) ? 'aktif' : '');
        var li = el('li', st);
        li.appendChild(el('span', 'low-tahapan-titik', st === 'selesai' ? '✓' : String(i + 1)));
        li.appendChild(el('span', 'low-tahapan-nama', n));
        ol.appendChild(li);
      });
      k.appendChild(ol);
    }

    k.appendChild(el('h3', 'low-status-judul', judul));
    isi.forEach(function (p) { k.appendChild(el('p', 'low-status-isi', p)); });

    function buatTombol(t, kelas) {
      if (t[1] === 'wa') {
        var a = el('a', kelas, t[0]);
        isiAwal = { wa: wa, nama: x.nama_depan || '' };
        a.href = 'https://wa.me/' + WA_REKRUTMEN + '?text=' + encodeURIComponent(pesanWaBerkas());
        a.target = '_blank'; a.rel = 'noopener';
        return a;
      }
      var b = el('button', kelas, t[0]); b.type = 'button';
      b.addEventListener('click', function () {
        isiAwal = { wa: wa };
        pindah(function () { bukaForm('pengajar_tahap2'); });
      });
      return b;
    }
    if (tombol || tombolKedua) {
      var aksi = el('div', 'low-status-aksi');
      if (tombol) aksi.appendChild(buatTombol(tombol, 'btn btn-primary'));
      if (tombolKedua) aksi.appendChild(buatTombol(tombolKedua, 'btn-ghost low-status-link'));
      k.appendChild(aksi);
    }
    if (x.wa_akhir) k.appendChild(el('div', 'low-wa-akhir', 'Nomor WhatsApp terdaftar berakhiran ' + x.wa_akhir));
    return k;
  }

  /* ---------- Mulai ---------- */
  /* ---------- Statistik publik (angka saja) ---------- */
  var LABEL_STATUS = {
    diproses: 'Sedang diproses', dicek: 'Sedang dicek', tahap2: 'Tahap 2',
    interview: 'Interview', diterima: 'Diterima', tidak_lolos: 'Belum lolos'
  };
  function bulat(n) { return Number(n || 0).toLocaleString('id-ID'); }

  function muatStatistik() {
    muatSupabase(function (c) {
      c.rpc('statistik_lamaran').then(function (r) {
        if (r.error || !r.data) return;
        var d = r.data, ps = d.per_status || {}, pp = d.per_posisi || {};
        var proses = (ps.diproses || 0) + (ps.dicek || 0) + (ps.tahap2 || 0) + (ps.interview || 0);
        $('statTotal').textContent = bulat(d.total);
        $('statDiterima').textContent = bulat(ps.diterima || 0);
        $('statProses').textContent = bulat(proses);
        var rinci = $('statRinci'); rinci.textContent = '';
        [['pengajar', 'Pengajar'], ['koordinator', 'Koordinator Pengajar'], ['deal_maker', 'Deal Maker']].forEach(function (x) {
          var v = pp[x[0]] || { total: 0, diterima: 0 };
          rinci.appendChild(el('div', null, x[1] + ': ' + bulat(v.total) + ' pendaftar, ' + bulat(v.diterima) + ' diterima'));
        });
        var w = d.diperbarui ? new Date(d.diperbarui) : new Date();
        $('statWaktu').textContent = 'Diperbarui ' + w.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
        $('lowStatistik').hidden = false;
      });
    }, function () { /* statistik tidak wajib: kalau gagal, bagian ini disembunyikan */ });
  }

  /* ---------- Cek status pribadi ---------- */
  function bukaCek() { pindah(function () { tampil('viewStatus'); $('cekPesan').textContent = ''; $('cekHasil').textContent = ''; }); }

  function kirimCek(e) {
    e.preventDefault();
    var wa = $('cekWa').value.replace(/\D/g, '');
    if (wa.indexOf('62') === 0) wa = '0' + wa.slice(2); else if (wa.charAt(0) === '8') wa = '0' + wa;
    var pesan = $('cekPesan'), hasil = $('cekHasil'), btn = $('cekKirim');
    pesan.textContent = ''; pesan.className = 'low-pesan'; hasil.textContent = '';
    if (wa.length < 10 || wa.length > 15) { pesan.textContent = 'Nomor WhatsApp belum valid. Contoh: 0812-3456-7890'; pesan.className = 'low-pesan bad'; return; }
    btn.disabled = true; btn.textContent = 'Memeriksa...';
    function selesai() { btn.disabled = false; btn.textContent = 'Cek status'; }
    muatSupabase(function (c) {
      c.rpc('cek_status_lamaran_wa', { p_wa: wa }).then(function (r) {
        selesai();
        if (r.error) {
          var m = (r.error.message || '');
          pesan.textContent = m.indexOf('Terlalu banyak') >= 0 ? m : 'Status belum bisa diperiksa. Coba lagi beberapa saat.';
          pesan.className = 'low-pesan bad';
          return;
        }
        var daftar = r.data || [];
        if (!daftar.length) {
          hasil.appendChild(el('div', 'low-hasil-kartu', 'Tidak ada lamaran dengan nomor WhatsApp tersebut. Pastikan nomor sama dengan yang dipakai saat mendaftar.'));
          return;
        }
        daftar.forEach(function (x) { hasil.appendChild(kartuStatus(x, wa)); });
      });
    }, function () { selesai(); pesan.textContent = 'Tidak dapat terhubung. Periksa koneksi Anda lalu coba lagi.'; pesan.className = 'low-pesan bad'; });
  }

  function mulai() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-posisi]'), function (b) {
      b.addEventListener('click', function () { bukaPosisi(b.getAttribute('data-posisi')); });
    });
    $('lowBack').addEventListener('click', kembali);
    $('lowPilihLagi').addEventListener('click', function () { riwayat = []; pindah(gambarPilih, true); });
    pindah(gambarPilih, true);
    $('lowBukaCek').addEventListener('click', bukaCek);
    $('formCek').addEventListener('submit', kirimCek);
    muatStatistik();
    setInterval(function () { if (!document.hidden) muatStatistik(); }, 30000);
    var h = (location.hash || '').replace('#', '');
    if (h === 'koordinator' || h === 'deal_maker' || h === 'pengajar') bukaPosisi(h);
  }

  function bukaPosisi(p) {
    jawabanPenyaring = {};
    if (p === 'pengajar') pindah(function () { tampilQuiz(Q1); tampil('viewQuiz'); });
    else pindah(function () { bukaForm(p); });
  }
  mulai();
})();
