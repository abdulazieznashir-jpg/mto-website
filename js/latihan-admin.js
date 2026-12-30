/* Panduan & latihan untuk Admin After Sales dan Admin Deal Maker (admin.html).
 * Isi: PELAJARAN (langkah kerja), LAYAR (latihan di layar asli dengan peserta contoh), KASUS (soal pilihan dengan pembahasan).
 * Data contoh disuapkan ke js/mode-trial.js lewat MTO_CONTOH.data(); selama latihan tidak ada yang terkirim ke database.
 * WAJIB dimuat setelah mode-trial.js dan sebelum pustaka Supabase. Berkas ini bisa dibaca publik: jangan tulis data asli. */
(function () {
  'use strict';
  if (window.MTO_CONTOH) return;

  /* ================= PELAJARAN ================= */
  var PELAJARAN = {
    aftersales: [
      { id: 'peta', judul: 'Tugas After Sales dan peta layar', l: ['Anda menerima peserta **setelah pembayaran diverifikasi**, lalu memastikan ia masuk grup, punya pengajar, belajar, dan diajak lanjut.', '**Beranda**: peserta yang menunggu masuk grup. **Peserta**: data murid, pembayaran, daftar ulang. **Halaqoh**: pengajar dan isi kelasnya.', '**Tugas**: absen sesi dan daftar tugas harian. **Masalah**: data yang belum beres. **Notifikasi**: kabar dari sistem.', '**Transkrip** bagian usulan masih berupa contoh, tombolnya belum aktif.'] },
      { id: 'masuk', judul: 'Peserta baru: masuk grup', l: ['Buka **Beranda**, lihat **Peserta Menunggu Masuk Grup**. Yang paling lama menunggu ada di atas.', 'Tekan **Detail** untuk memeriksa kelas, hari, dan jam. Data keliru: tekan **Edit**.', 'Undang ke grup lewat WhatsApp lebih dulu.', 'Tekan **Konfirmasi Masuk** hanya setelah ia **benar-benar sudah ada di grup**.'] },
      { id: 'lunas', judul: 'Pembayaran dan bukti transfer', l: ['Di halaman **Peserta**, bagian **Pembayaran pendaftar** memisahkan Belum lunas dan Sudah lunas.', 'Sebelum **Konfirmasi lunas**, cocokkan nominal dan rekening dengan uang yang benar-benar masuk. Screenshot saja bisa dipalsukan.', '**Konfirmasi lunas** juga mengirim sinyal pembelian ke iklan Meta. Anggap tidak bisa dibatalkan.'] },
      { id: 'tempat', judul: 'Menempatkan pengajar', l: ['Di **Peserta**, bagian **Belum punya guru**, pilih muridnya.', 'Hanya pengajar dengan jenis kelamin yang sesuai yang ditawarkan. Yang cocok di waktu permintaan tampil di atas.', 'Lihat sisa menit pengajar. Lama sesi: Silver 10 menit, Gold 20 menit, Platinum 30 menit.', 'Jika muncul **jam permintaan sudah terisi**, pilih pengajar lain atau tanyakan jam lain ke peserta.'] },
      { id: 'ulang', judul: 'Daftar ulang (perpanjang)', l: ['Murid lama **jangan didaftarkan sebagai peserta baru**. Buka **Detail** pesertanya, tekan **Daftar ulang**.', 'Pilih 1 atau 3 bulan, buat invoice, lalu **Salin invoice** atau kirim lewat **WhatsApp peserta**.', 'Setelah ia membayar: **Unggah bukti transfer**, periksa, lalu **Sudah bayar, verifikasi**.', 'Ia tidak jadi lanjut: **Batalkan pesanan**.'] },
      { id: 'koreksi', judul: 'Salah data, salah kirim, atau batal', l: ['**Edit**: memperbaiki data peserta.', '**Rollback** di antrean After Sales: mengembalikan data ke Deal Maker. Bisa hanya bila belum masuk grup dan belum punya pengajar.', '**Rollback** pada data peserta yang sudah masuk grup: membatalkan status masuk grup.', '**Hapus**: pindah ke **Tempat Sampah After Sales**, masih bisa dipulihkan.'] },
      { id: 'kalender', judul: 'Irama satu periode', l: ['Awal periode: siapkan file dan absensi, undang peserta baru, buka grup dengan pesan pembuka, japri peserta baru.', 'Pertengahan: kirim form kepuasan.', 'Menjelang akhir: japri peserta **H-10, H-5, H-3, H-1**, dan minta capaian ke pengajar.', 'Sesudah: rekap lanjut atau tidak lanjut beserta alasan, sertifikat, testimoni, dan ajakan kembali **H+30**.', 'Tanggal pastinya ada di halaman **Tugas** dan Kalender Ops. Ikuti itu.'] },
      { id: 'grup', judul: 'Aturan grup WhatsApp', l: ['**2 Grup Besar permanen**: tidak dihapus dan tidak dibuat ulang. Cukup ganti nama, keterangan, dan tanggal.', 'Grup halaqah baru **hanya dibuat saat ada guru baru**. Guru lama: cukup perbarui nama dan deskripsi grup.', 'Gurunya tidak lanjut: beri tahu peserta bahwa akan diganti, lalu pindahkan ke pengajar baru.'] },
      { id: 'absen', judul: 'Absen sesi dan izin', l: ['Di **Tugas**, mulai sesi saat mulai bekerja dan selesaikan saat berhenti. Terlambat tetap tercatat.', 'Jam paten wajib. Akan terlambat atau tidak bisa hadir: ajukan izin **sebelum sesi mulai**.', 'Izin dan cuti paling lambat **H-1** (tanggal 10 sampai 12 dan 25 sampai 27: **H-2**). Sakit dan mendadak boleh hari itu.'] },
      { id: 'bug', judul: 'Aplikasi bermasalah', l: ['Jangan pindah halaman. Tekan **Lapor** (🐞) di tepi kanan, lingkari bagiannya, tulis apa yang terjadi, lalu kirim.', 'Tutup data peserta yang tidak perlu dengan kotak hitam.'] }
    ],
    dealmaker: [
      { id: 'peta', judul: 'Tugas Deal Maker dan peta layar', l: ['Anda mengurus calon peserta dari **chat pertama sampai pembayarannya terverifikasi** dan datanya lengkap untuk After Sales.', '**Beranda**: antrean kerja (Verifikasi, Follow up, Closing) dan angka periode Anda.', '**Follow Up**: semua lead dengan tahap FU1 sampai FU5 dan pencarian nama atau nomor.', '**Tugas**: absen sesi dan tugas tiap shift. **Notifikasi**: kabar dari sistem.'] },
      { id: 'harian', judul: 'Urutan kerja tiap shift', l: ['Absen sesi di **Tugas**.', 'Pantau pesan WhatsApp, balas, dan catat lead baru.', 'Kerjakan **Verifikasi** dulu (orangnya sudah transfer dan menunggu), baru **Follow up**.', 'Unggah transkrip chat hari itu, lalu centang tugasnya.'] },
      { id: 'tambah', judul: 'Menambah data peserta', l: ['Di **Beranda** tekan **Tambahkan data peserta**.', 'Pilih **siapa yang mendaftar**. Kalau bukan dirinya sendiri, isi data pendaftar dan centang persetujuan peserta.', 'Isi data **peserta** (bukan data orang tuanya) di bagian Data peserta.', 'Pilih program, paket, durasi, hari, dan jam, lalu simpan. Setelah itu muncul **Konfirmasi Closing**; isi hanya bila ia memang sudah closing.'] },
      { id: 'fu', judul: 'Follow up', l: ['Tangga follow up: **H+1, H+3, H+7, H+14** sejak chat terakhir.', 'Tekan **Catat follow-up**. Pilih tahap berikutnya, metode, dan **hasil yang sebenarnya**.', 'Ia minta dihubungi lagi: pilih **Minta dihubungi lagi** dan isi tanggalnya.', 'Tulis catatan singkat supaya follow up berikutnya nyambung.'] },
      { id: 'verif', judul: 'Verifikasi bukti transfer', l: ['Buka antrean **Verifikasi**, lalu buka **Bukti transfer**.', 'Cocokkan nama, nominal, rekening tujuan, dan tanggal. Pastikan uangnya benar-benar masuk.', 'Cocok dan data lengkap: **Bukti valid, konfirmasi**. Bukti salah atau tidak terbaca: **Minta bukti ulang**.', 'Tombol konfirmasi mati berarti **ada data yang belum diisi**. Lengkapi lewat **Edit**.'] },
      { id: 'closing', judul: 'Closing dan kirim ke After Sales', l: ['**Tandai Closing** pada lead membuka formulir closing. Data itu yang dipakai After Sales.', 'Data wajib: nama, WhatsApp, email, jenis kelamin, program, paket, durasi, jumlah peserta, hari, jam, dan total bayar.', 'Lead dari catatan lama: tekan **Lengkapi data**, lalu **Data lengkap**.', 'Satu email hanya boleh punya satu pendaftaran terkonfirmasi.'] },
      { id: 'harga', judul: 'Harga dan paket', l: ['**Silver** (10 menit): Rp199.000 per bulan. **Gold** (20 menit): Rp349.000. **Platinum** (30 menit): Rp499.000.', 'Paket **3 bulan** (hemat): Silver **Rp525.000**, Gold **Rp921.000**, Platinum **Rp1.317.000**. Cek total di layar; kalau berbeda dari ini, betulkan lewat **Edit** atau lapor.', 'Itu harga promo sampai **16 Januari 2027**. Sesudahnya: Rp350.000, Rp580.000, Rp875.000 per bulan, tanpa potongan 3 bulan.', 'Durasi 1 atau 3 bulan. Program: Pra Tahsin, Tahsin Reguler, Ziyadah, Muroja\'ah.', 'Jangan menjanjikan diskon yang belum disetujui Pembina.'] },
      { id: 'sampah', judul: 'Data dobel atau bukan lead', l: ['**Hapus** memindahkan ke **Tempat Sampah**, masih bisa dipulihkan.', 'Cek dulu dengan pencarian nomor di **Follow Up** sebelum menambah data, supaya tidak dobel.', 'Data dikembalikan dari After Sales: baca notifikasinya, perbaiki, lalu verifikasi ulang.'] },
      { id: 'bug', judul: 'Aplikasi bermasalah', l: ['Jangan pindah halaman. Tekan **Lapor** (🐞) di tepi kanan, lingkari bagiannya, tulis apa yang terjadi, lalu kirim.', 'Tutup data peserta yang tidak perlu dengan kotak hitam.'] }
    ]
  };

  /* ================= KASUS (jawaban pertama = benar, diacak saat tampil) ================= */
  function K(id, topik, soal, pilihan, sebab) { return { id: id, topik: topik, soal: soal, pilihan: pilihan, sebab: sebab }; }
  var KASUS = {
    aftersales: [
      K('a1', 'Masuk grup', 'Undangan grup sudah Anda kirim ke Bu Sari, tetapi ia belum bergabung. Apa yang dilakukan?', ['Biarkan di antrean, ingatkan lewat japri, tekan Konfirmasi Masuk setelah ia bergabung', 'Tekan Konfirmasi Masuk sekarang supaya antrean bersih', 'Hapus dari antrean, nanti ditambah lagi'], 'Konfirmasi Masuk mencatat bahwa ia sudah di grup. Kalau ditekan terlalu cepat, tidak ada lagi yang mengingatkan.'),
      K('a2', 'Masuk grup', 'Ada 6 orang di antrean. Mana yang didahulukan?', ['Yang paling lama menunggu', 'Yang paketnya paling mahal', 'Yang paling baru membayar'], 'Antrean diurutkan dari yang paling lama. Orang yang sudah bayar lalu didiamkan paling mudah kecewa.'),
      K('a3', 'Data salah', 'Di antrean, peserta yang meminta belajar akhir pekan tercatat weekday. Belum masuk grup. Langkah terbaik?', ['Konfirmasi ke peserta, lalu perbaiki lewat Edit', 'Rollback ke Deal Maker lalu lupakan', 'Biarkan, pengajar akan tahu sendiri'], 'Salah kecil bisa Anda betulkan lewat Edit. Data hari dan jam dipakai untuk memilih pengajar.'),
      K('a4', 'Data salah', 'Ternyata peserta di antrean belum benar-benar membayar (bukti milik orang lain). Belum masuk grup, belum ada pengajar.', ['Rollback ke Deal Maker dan sampaikan alasannya lewat chat ke Deal Maker itu', 'Konfirmasi Masuk dulu, bayarnya menyusul', 'Hapus lalu tidak usah memberi tahu'], 'Rollback mengembalikan data ke Deal Maker untuk diperiksa ulang. Tombolnya tidak meminta alasan, jadi kabari sendiri.'),
      K('a5', 'Data salah', 'Anda ingin Rollback ke Deal Maker, tetapi peserta sudah punya pengajar. Apa urutannya?', ['Lepas pengajarnya dulu (dan batalkan masuk grup bila sudah), baru Rollback', 'Hapus peserta lalu daftarkan ulang', 'Tidak ada yang bisa dilakukan'], 'Sistem menolak Rollback selama peserta masih punya pengajar atau sudah masuk grup.'),
      K('a6', 'Tempat Sampah', 'Anda salah menekan Hapus pada peserta yang benar. Apa yang dilakukan?', ['Buka Tempat Sampah After Sales di Beranda lalu pulihkan', 'Daftarkan lagi dari nol', 'Minta ia membayar ulang'], 'Hapus hanya memindahkan ke Tempat Sampah. Mendaftarkan ulang membuat data dobel.'),
      K('a7', 'Pembayaran', 'Peserta mengirim screenshot transfer, tetapi di mutasi rekening uangnya belum terlihat.', ['Tunggu dan cek mutasi lagi, sampaikan dengan sopan bahwa sedang dicek', 'Konfirmasi lunas, screenshot sudah cukup', 'Tuduh buktinya palsu'], 'Konfirmasi lunas juga dikirim ke iklan sebagai pembelian. Pastikan uang masuk dulu.'),
      K('a8', 'Pembayaran', 'Nominal yang masuk Rp199.000 padahal tagihannya Gold 1 bulan Rp349.000.', ['Jangan konfirmasi; hubungi peserta, pastikan paket yang diinginkan atau kekurangannya', 'Konfirmasi lunas, selisihnya kecil', 'Ubah sendiri paketnya tanpa bertanya'], 'Paket menentukan lama sesi. Keputusan paket ada di peserta, bukan di admin.'),
      K('a9', 'Daftar ulang', 'Murid lama ingin lanjut 3 bulan. Apa yang dilakukan?', ['Buka Detail murid itu, tekan Daftar ulang, pilih 3 bulan', 'Isi formulir peserta baru dengan data yang sama', 'Cukup catat di buku, nanti diinput'], 'Daftar ulang menyambung riwayat, pengajar, dan grupnya. Peserta baru membuat data kembar.'),
      K('a10', 'Daftar ulang', 'Invoice daftar ulang sudah dibuat, lalu peserta bilang tidak jadi lanjut.', ['Batalkan pesanan, lalu catat alasannya', 'Biarkan invoicenya menggantung', 'Tekan Sudah bayar supaya hilang dari daftar'], 'Sudah bayar berarti uang diterima. Alasan tidak lanjut dipakai untuk rekap dan ajakan kembali.'),
      K('a11', 'Pengajar', 'Peserta perempuan meminta jam 19.00, tetapi jam itu sudah terisi di pengajar yang ia sebut.', ['Tawarkan pengajar perempuan lain di jam itu, atau tanya jam lain ke peserta', 'Tempatkan ke pengajar laki-laki yang kosong', 'Tempatkan saja, nanti pengajarnya yang mengatur'], 'Sistem hanya menawarkan pengajar berjenis kelamin sesuai dan menolak jam yang sudah terpakai.'),
      K('a12', 'Pengajar', 'Gurunya tidak lanjut periode depan. Apa yang dilakukan?', ['Beri tahu pesertanya akan diganti, lalu tempatkan ke pengajar baru', 'Diam saja sampai kelas pertama', 'Hapus peserta-pesertanya'], 'Peserta perlu tahu sebelum kelasnya berubah.'),
      K('a13', 'Grup', 'Periode baru mulai. Apa yang dilakukan pada 2 Grup Besar?', ['Ganti nama, keterangan, dan tanggal', 'Hapus lalu buat baru', 'Buat grup tambahan tiap periode'], 'Dua Grup Besar bersifat permanen.'),
      K('a14', 'Grup', 'Kapan grup halaqah baru dibuat?', ['Saat ada guru baru', 'Setiap periode baru', 'Setiap ada peserta baru'], 'Guru lama memakai grup lama dengan nama dan deskripsi diperbarui.'),
      K('a15', 'Kalender', 'Masa belajar seorang peserta berakhir 10 hari lagi.', ['Japri H-10 untuk konfirmasi lanjut dan booking slot', 'Tunggu sampai hari terakhir', 'Keluarkan dari grup sekarang'], 'Pengingat H-10, H-5, H-3, H-1 memberi waktu peserta memutuskan dan menjaga slot pengajarnya.'),
      K('a16', 'Kalender', 'Sebulan setelah seorang peserta tidak lanjut, apa tugasnya?', ['Ajak kembali (H+30) dengan sopan', 'Hapus datanya', 'Tidak perlu apa-apa'], 'Ajakan kembali H+30 termasuk tugas After Sales.'),
      K('a17', 'Layanan', 'Orang tua marah: anaknya dua kali menunggu, pengajar tidak datang.', ['Dengarkan, minta maaf atas kejadiannya, cek jadwal, lalu sampaikan kapan Anda memberi kabar', 'Jelaskan bahwa itu kesalahan pengajar, bukan admin', 'Langsung janjikan uang kembali'], 'Praktik umum: akui, periksa, beri tenggat kabar. Jangan menjanjikan uang tanpa persetujuan Pembina.'),
      K('a18', 'Layanan', 'Peserta meminta uang kembali karena berubah pikiran. Anda tidak tahu aturannya.', ['Catat alasannya, teruskan ke Pembina, beri tahu peserta kapan ada jawaban', 'Tolak langsung', 'Setujui supaya cepat selesai'], 'Keputusan uang di luar wewenang admin. Jangan mengarang aturan.'),
      K('a19', 'Keamanan data', 'Seseorang mengaku paman peserta dan meminta nomor serta jadwal anak itu.', ['Jangan diberikan; hubungi orang tua atau wali yang terdaftar', 'Berikan karena keluarga', 'Berikan jadwalnya saja'], 'Data peserta, apalagi anak, hanya untuk orang yang terdaftar.'),
      K('a20', 'Keamanan data', 'Rekan baru meminta kata sandi akun Anda untuk membantu sebentar.', ['Tolak; minta Pembina membuatkan aksesnya sendiri', 'Berikan lewat WhatsApp', 'Berikan lalu ganti bulan depan'], 'Setiap tindakan tercatat atas nama akun. Akun tidak dipinjamkan.'),
      K('a21', 'Masalah data', 'Nomor WhatsApp seorang peserta tidak bisa dihubungi dan Anda belum punya nomor lain.', ['Catat di halaman Masalah, lalu tanyakan ke Deal Maker yang mendaftarkan', 'Hapus pesertanya', 'Isi nomor asal supaya lengkap'], 'Masalah yang tercatat tidak terlupa. Data karangan lebih berbahaya daripada data kosong.'),
      K('a22', 'Absen', 'Anda tahu akan terlambat 20 menit untuk sesi jam paten besok pagi.', ['Ajukan izin terlambat sekarang, sebelum sesi mulai', 'Ajukan setelah sampai', 'Tidak usah, toh hanya 20 menit'], 'Keterlambatan tetap tercatat, tetapi izin yang diajukan sebelum sesi menandai ada pemberitahuan.'),
      K('a23', 'Bug', 'Tombol Konfirmasi Masuk selalu gagal.', ['Tekan Lapor di halaman itu, lingkari tombolnya, tulis apa yang terjadi', 'Kirim screenshot ke grup WhatsApp', 'Tekan berkali-kali sampai berhasil'], 'Laporan dari tombol Lapor membawa info halaman dan tidak tertumpuk di chat.')
    ],
    dealmaker: [
      K('d1', 'Balas cepat', 'Lead baru bertanya "biayanya berapa?" tanpa menyebut apa-apa lagi.', ['Sebut harga tiap paket singkat, lalu tanya untuk siapa dan ingin program apa', 'Kirim daftar panjang semua aturan', 'Jawab "nanti saya kabari"'], 'Praktik umum: jawab yang ditanyakan dulu, lalu gali kebutuhan dengan satu atau dua pertanyaan.'),
      K('d2', 'Harga', 'Tanggal 3 Januari 2027, calon peserta memilih Gold 3 bulan. Berapa totalnya?', ['Rp921.000', 'Rp1.047.000', 'Rp1.740.000'], 'Paket 3 bulan Gold Rp921.000 (lebih hemat dari bayar bulanan), berlaku selama promo sampai 16 Januari 2027.'),
      K('d3', 'Harga', 'Tanggal 20 Januari 2027, calon peserta memilih Silver 1 bulan.', ['Rp350.000', 'Rp199.000', 'Rp580.000'], 'Promo berakhir 16 Januari 2027.'),
      K('d4', 'Harga', 'Calon peserta menawar: "Kasih diskon dong, Kak."', ['Jelaskan harga yang berlaku; diskon hanya bila sudah disetujui Pembina', 'Beri diskon sendiri supaya closing', 'Akhiri percakapan'], 'Diskon karangan membuat tagihan tidak cocok dan merugikan peserta lain.'),
      K('d5', 'Paket', 'Ia ingin sesi 30 menit. Paket mana?', ['Platinum', 'Gold', 'Silver'], 'Silver 10 menit, Gold 20 menit, Platinum 30 menit.'),
      K('d6', 'Data', 'Seorang ibu mendaftarkan anaknya usia 8 tahun. Nama siapa yang diisi di Data peserta?', ['Nama anaknya; nama ibu di Data pendaftar', 'Nama ibunya', 'Keduanya digabung'], 'Peserta adalah yang belajar. Pilih "Orang tua atau wali, untuk anak".'),
      K('d7', 'Data', 'Suami mendaftarkan istrinya, tetapi belum jelas istrinya setuju.', ['Tanyakan dulu persetujuan istri; baru centang setuju', 'Centang saja, pasti setuju', 'Daftarkan atas nama suami'], 'Persetujuan peserta wajib bila didaftarkan orang lain. Jangan centang yang belum benar.'),
      K('d8', 'Data', 'Calon peserta belum punya email, padahal sudah mau transfer.', ['Minta ia membuat atau meminjam email aktif; jangan mengarang email', 'Isi email asal', 'Isi email Anda sendiri'], 'Email dipakai untuk akun peserta. Sistem menolak email sementara saat diverifikasi.'),
      K('d9', 'Data', 'Sistem menolak: email ini sudah punya pendaftaran terkonfirmasi.', ['Cek apakah ia murid lama (daftar ulang) atau keluarga lain; minta email berbeda atau teruskan ke After Sales', 'Ubah satu huruf emailnya sendiri', 'Hapus data lamanya'], 'Satu email hanya boleh punya satu pendaftaran terkonfirmasi.'),
      K('d10', 'Follow up', 'Ia belum membalas sejak Anda mengirim harga kemarin.', ['Follow up hari ini (H+1) dengan pesan singkat dan satu pertanyaan mudah', 'Tunggu seminggu', 'Kirim lima pesan beruntun'], 'Tangga follow up: H+1, H+3, H+7, H+14.'),
      K('d11', 'Follow up', 'Ia berkata "Saya tanya suami dulu, kabari hari Sabtu ya."', ['Catat hasil "Minta dihubungi lagi" dengan tanggal Sabtu', 'Catat "Tidak terhubung"', 'Tidak perlu dicatat'], 'Tanggal berikutnya membuat janji itu tidak terlupa.'),
      K('d12', 'Follow up', 'Ia dengan jelas berkata tidak jadi dan minta jangan dihubungi lagi.', ['Ucapkan terima kasih, catat di riwayat, dan berhenti menghubungi', 'Lanjutkan sampai FU5', 'Kirim promo tiap hari'], 'Menghormati penolakan menjaga nama baik. Ini praktik umum.'),
      K('d13', 'Follow up', 'Telepon tidak diangkat dan WhatsApp centang satu. Hasil apa yang dicatat?', ['Tidak terhubung', 'Terhubung', 'Minta dihubungi lagi'], 'Catat yang sebenarnya supaya angka follow up bisa dipercaya.'),
      K('d14', 'Verifikasi', 'Bukti transfer buram, nominalnya tidak terbaca.', ['Minta bukti ulang', 'Konfirmasi karena orangnya ramah', 'Hapus lead'], 'Yang tidak terbaca belum bisa dicocokkan.'),
      K('d15', 'Verifikasi', 'Bukti terlihat benar, tetapi tanggalnya bulan lalu.', ['Jangan konfirmasi dulu; cek mutasi dan tanyakan, pastikan bukan bukti lama', 'Konfirmasi', 'Ganti tanggalnya'], 'Bukti lama bisa terkirim ulang, sengaja atau tidak.'),
      K('d16', 'Verifikasi', 'Tombol "Bukti valid, konfirmasi" tidak bisa ditekan.', ['Baca tulisan "Belum diisi", lengkapi lewat Edit', 'Muat ulang berkali-kali', 'Minta bukti ulang'], 'Tombol mati karena data wajib belum lengkap.'),
      K('d17', 'Closing', 'Ia berkata "Oke besok saya transfer."', ['Catat follow-up; tandai closing setelah pembayaran benar ada', 'Tandai closing sekarang', 'Tandai closing dengan total nol'], 'Janji transfer belum closing. Closing mengirim data ke After Sales dan sinyal pembelian ke iklan.'),
      K('d18', 'Duplikat', 'Sebelum menambah peserta, Anda ingat nomornya mungkin sudah ada.', ['Cari nomornya di Follow Up; kalau ada, lanjutkan data itu', 'Tambah saja, nanti After Sales membereskan', 'Hapus yang lama tanpa melihat'], 'Data dobel membuat satu orang dihubungi dua kali.'),
      K('d19', 'Dikembalikan', 'Data Anda dikembalikan dari After Sales.', ['Baca catatan atau tanyakan alasannya, perbaiki, lalu verifikasi ulang', 'Verifikasi ulang tanpa diperiksa', 'Buat data baru'], 'Verifikasi ulang tanpa perbaikan akan dikembalikan lagi.'),
      K('d20', 'Keamanan data', 'Teman meminta daftar nomor lead untuk promosi usahanya.', ['Tolak; nomor lead hanya untuk urusan MTO', 'Berikan sebagian', 'Berikan bila dibayar'], 'Calon peserta memberi nomor untuk urusan belajar, bukan untuk dibagikan.'),
      K('d21', 'Rutinitas', 'Shift Anda selesai, ada 3 chat penting hari ini.', ['Unggah transkrip ke logbook dan centang tugasnya', 'Cukup diingat', 'Hapus chat supaya rapi'], 'Transkrip harian termasuk tugas tiap shift.'),
      K('d22', 'Janji', 'Calon peserta bertanya apakah pasti hafal 1 juz dalam sebulan.', ['Jelaskan capaian tergantung kemampuan dan kehadiran; jangan menjanjikan', 'Jamin pasti bisa', 'Tidak dijawab'], 'Janji yang tidak bisa dipenuhi jadi keluhan di After Sales.')
    ]
  };

  /* ================= LATIHAN DI LAYAR ================= */
  var HARGA = { silver: 199000, gold: 349000, platinum: 499000 };
  if (Date.now() >= Date.parse('2027-01-17T00:00:00+07:00')) HARGA = { silver: 350000, gold: 580000, platinum: 875000 };
  function rp(n) { return 'Rp' + Number(n).toLocaleString('id-ID'); }
  function lalu(hari) { return new Date(Date.now() - hari * 86400000).toISOString(); }
  function cocok(a, b) { return String(a == null ? '' : a).trim().toLowerCase() === String(b).toLowerCase(); }
  function digit(a) { var d = String(a || '').replace(/\D/g, ''); return d.charAt(0) === '0' ? '62' + d.slice(1) : d; }
  function hanya(rec, nama) { return rec.filter(function (x) { return x.f === nama; }); }

  /* --- After Sales: konfirmasi masuk grup --- */
  function antre(id, nama, kelas, jk, hari) { return { id: id, email: 'contoh' + (-id) + '@contoh.invalid', nama: nama, kelas: kelas, jenis_kelamin: jk, durasi: 1, bayar_at: lalu(hari) }; }
  function grup(id, judul, cerita, daftar, benar, bantu) {
    return { id: id, peran: 'aftersales', judul: judul, hash: '#dashboard', cerita: cerita, bantu: bantu, sorot: ['.bd-konfirmasi'],
      data: { admin_daftar_menunggu_masuk_grup: daftar },
      periksa: function (rec) {
        var k = hanya(rec, 'admin_konfirmasi_masuk_grup').map(function (x) { return Number(x.a.p_id); });
        var salah = k.filter(function (i) { return benar.indexOf(i) < 0; }), kurang = benar.filter(function (i) { return k.indexOf(i) < 0; });
        var nm = function (i) { var p = daftar.filter(function (x) { return x.id === i; })[0]; return p.nama + ' (' + p.kelas + ')'; };
        if (salah.length) return 'Terkonfirmasi padahal belum masuk grup: ' + salah.map(nm).join(', ') + '.';
        if (kurang.length) return 'Belum dikonfirmasi: ' + kurang.map(nm).join(', ') + '.';
        return null;
      } };
  }
  /* --- After Sales: catat masalah --- */
  function masalah(id, judul, cerita, entitas, rujukan) {
    return { id: id, peran: 'aftersales', judul: judul, hash: '#masalah', cerita: cerita, sorot: ['.isu-manual summary', '#isuForm button[type="submit"]'],
      bantu: 'Buka "Catat masalah sendiri" di bawah halaman, pilih jenisnya, isi ' + (entitas === 'peserta' ? 'ID' : 'email') + ' dan judul singkat, lalu Simpan masalah.',
      data: {},
      periksa: function (rec) {
        var k = hanya(rec, 'admin_buat_isu').pop();
        if (!k) return 'Belum ada masalah yang disimpan.';
        if (k.a.p_entitas !== entitas) return 'Jenisnya seharusnya ' + (entitas === 'peserta' ? 'Peserta' : 'Pengajar') + '.';
        if (!cocok(k.a.p_rujukan, rujukan)) return (entitas === 'peserta' ? 'ID' : 'Email') + ' seharusnya ' + rujukan + ', terisi ' + k.a.p_rujukan + '.';
        if (String(k.a.p_judul || '').length < 8) return 'Judulnya terlalu pendek. Tulis apa masalahnya supaya orang lain paham.';
        return null;
      } };
  }
  /* --- Deal Maker: tambah peserta dari chat --- */
  var LABEL_ISIAN = { kasus: 'Pendaftar', nama: 'Nama peserta', jk: 'Jenis kelamin', wa: 'WhatsApp peserta', email: 'Email peserta', program: 'Program', kelas: 'Paket', durasi: 'Durasi', hari: 'Hari belajar', jam: 'Jam mulai', pendaftar_nama: 'Nama pendaftar', pendaftar_hub: 'Hubungan', pendaftar_wa: 'WhatsApp pendaftar', izin: 'Centang persetujuan' };
  function tambahPeserta(id, judul, cerita, mau) {
    return { id: id, peran: 'dealmaker', judul: judul, hash: '#dealmaker', cerita: cerita, sorot: ['#dmTambahBuka', '#dmTambahSimpan'],
      bantu: 'Tekan "Tambahkan data peserta", isi dari atas ke bawah sesuai chat, lalu Simpan. Jika formulir closing muncul, tutup saja: ia belum bayar.',
      data: {},
      periksa: function (rec) {
        var k = hanya(rec, 'buat_draf_peserta').pop();
        if (!k) return 'Belum ada data peserta yang disimpan.';
        var d = k.a.p_data || {}, salah = [];
        Object.keys(mau).forEach(function (f) {
          var ada = f === 'kasus' ? k.a.p_kasus : d[f];
          var sama = /wa$/.test(f) ? digit(ada) === digit(mau[f]) : cocok(ada, mau[f]);
          if (!sama) salah.push(LABEL_ISIAN[f] + (ada ? ' belum sesuai' : ' masih kosong'));
        });
        return salah.length ? salah.join(', ') + '. Baca chatnya sekali lagi.' : null;
      } };
  }
  /* --- Deal Maker: antrean lead (verifikasi dan follow up) --- */
  function lead(o) {
    var d = { id: '-101', sumber: 'pendaftaran', nama: 'Rahma (contoh)', wa: '6281200000101', email: 'rahma@contoh.invalid', jenis_kelamin: 'P', program: 'Tahsin · Reguler', kelas: 'gold', durasi: 1, peserta: 1, hari_diminta: 'weekday', jam_diminta: '19:00', total: HARGA.gold, harga: HARGA.gold, status: 'menunggu_verifikasi', dibuat_at: lalu(0), tahap_sudah: [], fu_terakhir: 0, tipe_customer: 'baru', badge: 'belum' };
    Object.keys(o || {}).forEach(function (k) { d[k] = o[k]; });
    return d;
  }
  function dataLead(l) {
    /* Kartu contoh mengikuti tindakan latihan (simpan, verifikasi, follow-up), supaya tidak tampak "belum diproses". */
    function kini() {
      var x = lead(l);
      (T() ? T().daftar() : []).forEach(function (r) {
        if (r.f === 'dm_edit_pendaftaran') Object.keys(r.a.p_data || {}).forEach(function (k) { if (r.a.p_data[k] !== '') x[k] = r.a.p_data[k]; });
        if (r.f === 'dm_verifikasi_bukti') x.status = 'diterima';
        if (r.f === 'dm_minta_bukti_ulang') x.status = 'menunggu_bayar';
        if (r.f === 'dm_catat_aktivitas') { x.tahap_sudah = x.tahap_sudah.concat([Number(r.a.p_tahap)]); x.fu_terakhir = Number(r.a.p_tahap); x.badge = 'sudah'; }
      });
      return x;
    }
    return {
      dm_daftar_lead: function (args) {
        var email = (args && args.p_email) || emailSesi(), x = kini(); x.dealmaker_email = email;
        var h = { semua: 1, belum: x.tahap_sudah.length ? 0 : 1, fu1: 0, fu2: 0, fu3: 0, fu4: 0, fu5: 0, closing: 0, belum_closing: 1 };
        x.tahap_sudah.forEach(function (t) { h['fu' + t] = 1; });
        /* Saringan diabaikan: kartu contoh selalu tampil, jadi tidak "hilang" di saringan "Belum FU". */
        return { jumlah: 1, hitung: h, daftar: [x] };
      },
      dm_detail_pendaftaran: function () { var x = kini(); x.kota = 'Bandung'; x.bank_pembayaran = 'BSI'; x.kurang = x.jam_diminta ? [] : ['Jam mulai']; return x; },
      dm_daftar_aktivitas: function () { return { daftar: [] }; }
    };
  }
  function verif(id, judul, cerita, o, mau, bantu) {
    return { id: id, peran: 'dealmaker', judul: judul, hash: '#dealmaker', cerita: cerita, bantu: bantu, sorot: ['[data-dm-antre="verifikasi"]', '.dmv-tombol-biru', '.dmv-tombol-merah'], data: dataLead(o),
      periksa: function (rec) {
        var v = hanya(rec, 'dm_verifikasi_bukti').length, u = hanya(rec, 'dm_minta_bukti_ulang').length;
        if (mau === 'valid') return u ? 'Buktinya cocok, tidak perlu minta ulang.' : v ? null : 'Belum dikonfirmasi.';
        if (mau === 'ulang') return v ? 'Bukti ini belum boleh dikonfirmasi. Dengan data asli, peserta akan masuk After Sales tanpa uang yang cocok.' : u ? null : 'Belum ada tindakan pada buktinya.';
        var e = hanya(rec, 'dm_edit_pendaftaran').pop();
        if (!e) return 'Data yang kosong belum dilengkapi lewat Edit.';
        var jam = (e.a.p_data || {}).jam_diminta;
        return /^0?5[:.]00$/.test(String(jam || '')) ? null : 'Jam mulai seharusnya 05:00, terisi ' + (jam || 'kosong') + '.';
      } };
  }
  function fu(id, judul, cerita, o, mau) {
    var x = { status: 'belum_closing' }; Object.keys(o || {}).forEach(function (k) { x[k] = o[k]; });
    return { id: id, peran: 'dealmaker', judul: judul, hash: '#followup', cerita: cerita, sorot: ['.dmv-catat', '.dmv-form-footer .dmv-primary'],
      bantu: 'Di halaman Follow Up, tekan "Catat follow-up" pada kartu contoh.', data: dataLead(x),
      periksa: function (rec) {
        var k = hanya(rec, 'dm_catat_aktivitas').pop();
        if (!k) return 'Follow-up belum disimpan.';
        var salah = [];
        if (Number(k.a.p_tahap) !== mau.tahap) salah.push('tahap seharusnya FU ' + mau.tahap);
        if (k.a.p_hasil !== mau.hasil) salah.push('pilihan "Hasil" belum sesuai cerita');
        if (mau.berikutnya && !k.a.p_tanggal_follow_up_berikutnya) salah.push('tanggal follow-up berikutnya belum diisi');
        if (String(k.a.p_catatan || '').trim().length < 5) salah.push('tulis catatan singkat');
        return salah.length ? salah.join(', ') + '.' : null;
      } };
  }

  var LAYAR = [
    grup('g1', 'Masuk grup: hanya yang sudah bergabung', 'Grup WhatsApp menunjukkan: Salma (contoh) sudah bergabung. Hana dan Lala belum. Catat di sistem dengan benar.', [antre(-11, 'Salma (contoh)', 'gold', 'P', 3), antre(-12, 'Hana (contoh)', 'silver', 'P', 1), antre(-13, 'Lala (contoh)', 'gold', 'P', 0)], [-11], 'Tekan "Konfirmasi Masuk" hanya pada Salma.'),
    grup('g2', 'Masuk grup: nama kembar', 'Ada dua Ahmad. Yang sudah bergabung adalah Ahmad paket Platinum. Yang lain belum.', [antre(-21, 'Ahmad (contoh)', 'silver', 'L', 2), antre(-22, 'Ahmad (contoh)', 'platinum', 'L', 1)], [-22], 'Lihat label paket di samping nama sebelum menekan.'),
    grup('g3', 'Masuk grup: baru diundang', 'Undangan sudah Anda kirim ke keduanya lima menit lalu. Belum ada yang bergabung. Lakukan yang benar.', [antre(-31, 'Nisa (contoh)', 'gold', 'P', 1), antre(-32, 'Dina (contoh)', 'silver', 'P', 0)], [], 'Jawaban yang benar: tidak menekan apa pun, lalu "Periksa jawaban".'),
    masalah('m1', 'Catat masalah: nomor tidak aktif', 'Peserta dengan ID 9001 (contoh) nomornya tidak bisa dihubungi sejak tiga hari lalu. Catat supaya tidak terlupa.', 'peserta', '9001'),
    masalah('m2', 'Catat masalah: pengajar tidak merespons', 'Pengajar fulan@contoh.invalid belum mengisi jadwal periode baru walau sudah di-japri dua kali. Catat.', 'pengajar', 'fulan@contoh.invalid'),
    tambahPeserta('t1', 'Tambah peserta: daftar sendiri', 'Chat: "Saya Laila, perempuan. WA 081200000201, email laila@contoh.invalid. Mau Tahsin Reguler paket Silver 1 bulan, Senin sampai Jumat jam 16.00."',
      { kasus: 'saya_sendiri', nama: 'Laila', jk: 'P', wa: '081200000201', email: 'laila@contoh.invalid', program: 'Tahsin · Reguler', kelas: 'silver', durasi: '1', hari: 'weekday', jam: '16:00' }),
    tambahPeserta('t2', 'Tambah peserta: ibu untuk anak', 'Chat dari Ibu Wati (WA 081200000301): "Saya mau daftarkan anak saya, Fikri, laki-laki. Nomor yang dipakai dia 081200000302, email fikri@contoh.invalid. Ziyadah, Gold, 3 bulan, Sabtu Ahad jam 08.00. Anaknya mau kok."',
      { kasus: 'ortu_untuk_anak', pendaftar_nama: 'Wati', pendaftar_hub: 'ibu', pendaftar_wa: '081200000301', izin: 'SETUJU', nama: 'Fikri', jk: 'L', wa: '081200000302', email: 'fikri@contoh.invalid', program: 'Tahfidz · Ziyadah', kelas: 'gold', durasi: '3', hari: 'weekend', jam: '08:00' }),
    tambahPeserta('t3', 'Tambah peserta: suami untuk istri', 'Chat dari Pak Hadi (WA 081200000401): "Istri saya, Rina, mau ikut Muroja\'ah paket Platinum 1 bulan, weekday jam 05.30. Dia sudah setuju. WA istri 081200000402, email rina@contoh.invalid."',
      { kasus: 'pasangan', pendaftar_nama: 'Hadi', pendaftar_hub: 'suami', pendaftar_wa: '081200000401', izin: 'SETUJU', nama: 'Rina', jk: 'P', wa: '081200000402', email: 'rina@contoh.invalid', program: "Tahfidz · Muroja'ah", kelas: 'platinum', durasi: '1', hari: 'weekday', jam: '05:30' }),
    verif('v1', 'Verifikasi: bukti cocok', 'Bukti transfer Rahma (contoh): nama Rahma, ' + rp(HARGA.gold) + ' ke rekening BSI, hari ini, dan uangnya sudah terlihat di mutasi. (Di latihan, gambar buktinya tidak ada.) Selesaikan.', {}, 'valid', 'Di antrean Verifikasi, tekan "Bukti valid, konfirmasi" lalu "Ya, bukti valid".'),
    verif('v2', 'Verifikasi: nominal tidak cocok', 'Tagihan Rahma (contoh) ' + rp(HARGA.gold) + ', tetapi bukti dan mutasi hanya menunjukkan ' + rp(HARGA.silver) + '. Selesaikan dengan benar (lalu dalam kenyataan, hubungi ia).', {}, 'ulang', 'Tekan "Minta bukti ulang" lalu "Ya, minta unggah ulang".'),
    verif('v3', 'Verifikasi: data belum lengkap', 'Rahma (contoh) sudah membayar, tetapi jam belajarnya kosong. Di chat ia menulis "habis Subuh, jam 5 ya". Lengkapi datanya.', { jam_diminta: null }, 'edit', 'Tekan "Edit" pada kartunya, isi Jam mulai 05:00, lalu "Simpan perubahan".'),
    fu('f1', 'Follow up pertama', 'Kemarin Anda mengirim harga ke Rahma (contoh). Hari ini Anda chat lagi, ia membalas: "Saya masih pikir-pikir." Catat.', {}, { tahap: 1, hasil: 'terhubung' }),
    fu('f2', 'Follow up: minta dihubungi lagi', 'Rahma (contoh) sudah di-FU sekali. Hari ini ia berkata: "Kabari lagi habis gajian, tanggal 2 ya." Catat beserta tanggalnya.', { tahap_sudah: [1], fu_terakhir: 1, badge: 'sudah' }, { tahap: 2, hasil: 'minta_follow_up', berikutnya: true }),
    fu('f3', 'Follow up: tidak terhubung', 'Rahma (contoh) sudah di-FU dua kali. Hari ini telepon tidak diangkat dan pesan centang satu. Catat.', { tahap_sudah: [1, 2], fu_terakhir: 2, badge: 'sudah' }, { tahap: 3, hasil: 'tidak_terhubung' })
  ];

  /* ================= Penghubung dengan mode latihan ================= */
  var KUNCI = 'mto_kasus', SIMPAN = 'mto_akademi';
  function T() { return window.MTO_TRIAL; }
  function baca(st, k) { try { return st.getItem(k) || ''; } catch (e) { return ''; } }
  function tulis(st, k, v) { try { if (v == null) st.removeItem(k); else st.setItem(k, v); } catch (e) { /* abaikan */ } }
  function emailSesi() {
    try { return String(JSON.parse(localStorage.getItem('sb-bvltmjurkgnzmwtgdaic-auth-token')).user.email || '').toLowerCase(); } catch (e) { return ''; }
  }
  function aktif() {
    var id = baca(sessionStorage, KUNCI);
    if (!id || !T() || !T().latihan()) return null;
    return LAYAR.filter(function (x) { return x.id === id; })[0] || null;
  }
  window.MTO_CONTOH = {
    data: function (fn, args) {
      var s = aktif(), d = s && s.data[fn];
      if (d === undefined || d === null) return null;
      var hasil = typeof d === 'function' ? d(args || {}) : d;
      return hasil; /* null = tidak ada contoh, diteruskan seperti biasa */
    },
    tampil: function () { return !!aktif(); },
    aktif: function () { return !!aktif(); },
    daftar: [], jumlah: function () { return 0; }, mulai: function () {}
  };

  /* ================= Tampilan ================= */
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks) e.textContent = teks; return e; }
  function tombol(cls, teks, klik) { var b = el('button', cls, teks); b.type = 'button'; b.addEventListener('click', klik); return b; }
  function tebal(t) {
    var p = document.createDocumentFragment();
    t.split('**').forEach(function (s, i) { p.appendChild(i % 2 ? el('b', '', s) : document.createTextNode(s)); });
    return p;
  }
  function nilai() { try { return JSON.parse(baca(localStorage, SIMPAN)) || {}; } catch (e) { return {}; } }
  function tandai(k) { var n = nilai(); n[k] = 1; tulis(localStorage, SIMPAN, JSON.stringify(n)); }

  function gaya() {
    if (document.getElementById('akGaya')) return;
    var s = el('style'); s.id = 'akGaya';
    s.textContent = 'dialog.ak{width:min(560px,calc(100vw - 20px));max-height:90vh;padding:0;border:0;border-radius:18px;background:#fff;color:#1D1D1F;overflow:auto}' +
      'dialog.ak::backdrop{background:rgba(0,0,0,.45)}.ak-isi{padding:16px;display:grid;gap:10px}.ak h2{margin:0;font-size:19px}.ak p{margin:0;line-height:1.45}' +
      '.ak button,#akKartu button{font:inherit;min-height:44px;cursor:pointer;border-radius:12px;border:1px solid #d2d2d7;background:#fff;color:#1D1D1F;padding:8px 12px}' +
      '.ak button.ak-utama,#akKartu button.ak-utama{background:#1D1D1F;border-color:#1D1D1F;color:#fff}' +
      '.ak .ak-baris{display:flex;gap:8px;flex-wrap:wrap}.ak .ak-baris>button{flex:1}.ak button[aria-pressed="true"]{background:#1D1D1F;color:#fff}' +
      '.ak .ak-item{text-align:left;width:100%}.ak .ak-item small{display:block;color:#6e6e73}.ak ol{margin:0;padding-left:20px;display:grid;gap:6px}' +
      '.ak .ak-opsi{text-align:left}.ak .ak-benar{background:#E7F6EC!important;border-color:#1B7F3B!important}.ak .ak-salah{background:#FDECEA!important;border-color:#B3261E!important}' +
      '#akKartu{position:fixed;left:8px;right:8px;bottom:calc(72px + env(safe-area-inset-bottom));z-index:2147482000;max-width:420px;margin-left:auto;background:#FFF8E1;color:#1D1D1F;border:1px solid #E0B400;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.25);padding:10px 12px;font-size:14px;line-height:1.4;max-height:46vh;overflow:auto;text-align:left}' +
      '#akKartu p{margin:4px 0}#akKartu .ak-baris{display:flex;gap:6px;flex-wrap:wrap}#akKartu .ak-baris button{flex:1}' +
      '@media (min-width:900px){#akKartu{left:auto;right:20px;bottom:20px;width:380px}}' +
      'body.ak-ada::after{content:"";display:block;height:150px}body.ak-ada .dm-bukti{display:none}' +
      '.ak-sorot{outline:3px solid #E0B400!important;outline-offset:3px}';
    document.head.appendChild(s);
  }

  function peranSendiri() {
    var a = window.MTO_ADMIN;
    if (!a) return '';
    var t = document.body.getAttribute('data-tampilan') || a.peran;
    return t === 'owner' ? 'owner' : (PELAJARAN[t] ? t : '');
  }

  var dlg, peranPilih, lain = {};
  function tutup() { if (dlg) { if (dlg.open) dlg.close(); dlg.remove(); dlg = null; } }
  function layar(judul, kembali) {
    gaya(); tutup();
    dlg = el('dialog', 'ak'); var isi = el('div', 'ak-isi');
    dlg.appendChild(isi); document.body.appendChild(dlg);
    dlg.addEventListener('close', function () { if (this === dlg) tutup(); });
    var atas = el('div', 'ak-baris');
    if (kembali) atas.appendChild(tombol('', '‹ Kembali', kembali));
    atas.appendChild(tombol('', 'Tutup', tutup));
    isi.append(atas, el('h2', '', judul));
    dlg.showModal();
    return isi;
  }

  function beranda() {
    var sendiri = peranSendiri();
    if (sendiri !== 'owner') peranPilih = sendiri;
    else if (!peranPilih) peranPilih = 'aftersales';
    var isi = layar('Panduan & latihan ' + (peranPilih === 'aftersales' ? 'After Sales' : 'Deal Maker'));
    if (sendiri === 'owner') {
      var pilih = el('div', 'ak-baris');
      [['aftersales', 'After Sales'], ['dealmaker', 'Deal Maker']].forEach(function (p) {
        var b = tombol('', p[1], function () { peranPilih = p[0]; beranda(); }); b.setAttribute('aria-pressed', String(peranPilih === p[0])); pilih.appendChild(b);
      });
      isi.appendChild(pilih);
    }
    var n = nilai(), pl = PELAJARAN[peranPilih], ks = KASUS[peranPilih], ly = LAYAR.filter(function (x) { return x.peran === peranPilih; });
    function hitung(arr, awal) { return arr.filter(function (x) { return n[awal + x.id]; }).length; }
    function menu(judul, ket, klik) { var b = tombol('ak-item', '', klik); b.append(el('b', '', judul), el('small', '', ket)); isi.appendChild(b); }
    isi.appendChild(el('p', '', 'Urutan yang disarankan: baca, praktik, lalu uji diri.'));
    menu('1. Pelajaran', hitung(pl, 'p:' + peranPilih + ':') + ' dari ' + pl.length + ' dibaca', daftarPelajaran);
    menu('2. Latihan di layar', hitung(ly, 'l:') + ' dari ' + ly.length + ' lulus · data contoh, tidak disimpan', daftarLayar);
    menu('3. Soal kasus', hitung(ks, 'k:') + ' dari ' + ks.length + ' pernah dijawab benar', function () { kuis(false); });
    if (lain.misi) isi.appendChild(tombol('', 'Misi dasar dan latihan bebas', function () { tutup(); lain.misi(); }));
    if (lain.tur) isi.appendChild(tombol('', 'Putar ulang tutorial', function () { tutup(); lain.tur(); }));
  }

  function daftarPelajaran() {
    var isi = layar('Pelajaran', beranda), n = nilai();
    PELAJARAN[peranPilih].forEach(function (p) {
      var kunci = 'p:' + peranPilih + ':' + p.id;
      isi.appendChild(tombol('ak-item', (n[kunci] ? '✓ ' : '') + p.judul, function () {
        var x = layar(p.judul, daftarPelajaran), ol = el('ol');
        p.l.forEach(function (t) { var li = el('li'); li.appendChild(tebal(t)); ol.appendChild(li); });
        x.append(ol, tombol('ak-utama', 'Sudah paham', function () { tandai(kunci); daftarPelajaran(); }));
      }));
    });
  }

  function daftarLayar() {
    var isi = layar('Latihan di layar', beranda), n = nilai();
    isi.appendChild(el('p', '', 'Halaman asli, orangnya contoh. Selama latihan tidak ada yang dikirim ke database.'));
    if (peranSendiri() === 'owner') { /* tampilan Pembina tidak punya tombol-tombol yang dilatih */
      isi.appendChild(el('p', '', 'Pindah dulu ke tampilan ' + (peranPilih === 'aftersales' ? 'After Sales' : 'Deal Maker') + ' lewat tombol Switch, lalu buka Panduan lagi.'));
      return;
    }
    LAYAR.filter(function (x) { return x.peran === peranPilih; }).forEach(function (s) {
      isi.appendChild(tombol('ak-item', (n['l:' + s.id] ? '✓ ' : '') + s.judul, function () { mulaiLayar(s); }));
    });
  }
  function mulaiLayar(s) {
    var t = T(); if (!t) return;
    t.nyalakan(); t.bersih();
    tulis(sessionStorage, KUNCI, s.id);
    if (location.hash !== s.hash) history.replaceState(null, '', location.pathname + location.search + s.hash);
    location.reload(); /* supaya halaman mengambil data contoh sejak awal */
  }
  function akhiri() { tulis(sessionStorage, KUNCI, null); var t = T(); if (t) t.akhiri(); }

  /* Kuis: satu soal per layar, langsung ada pembahasan; yang salah bisa diulang. */
  function acak(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function kuis(hanyaSalah, daftarUlang) {
    var n = nilai(), semua = KASUS[peranPilih];
    var urut = daftarUlang || acak(semua.filter(function (k) { return !n['k:' + k.id]; }));
    if (!urut.length) urut = acak(semua);
    var i = 0, benar = 0, salah = [];
    (function satu() {
      if (i >= urut.length) {
        var x = layar('Hasil: ' + benar + ' dari ' + urut.length + ' benar', beranda);
        if (salah.length) {
          x.appendChild(el('p', '', 'Perlu diulang: ' + salah.map(function (k) { return k.topik; }).filter(function (v, j, a) { return a.indexOf(v) === j; }).join(', ') + '.'));
          x.appendChild(tombol('ak-utama', 'Ulangi yang salah', function () { kuis(true, acak(salah)); }));
        }
        x.appendChild(tombol('', 'Selesai', beranda));
        return;
      }
      var k = urut[i], isi = layar('Soal ' + (i + 1) + ' dari ' + urut.length + ' · ' + k.topik, beranda), dijawab = false;
      var sebab = el('p'); sebab.setAttribute('role', 'status');
      var lanjut = tombol('ak-utama', 'Lanjut', function () { i++; satu(); }); lanjut.hidden = true;
      isi.appendChild(el('p', '', k.soal));
      var tombolTombol = acak(k.pilihan).map(function (teks) {
        var b = tombol('ak-opsi', teks, function () {
          if (dijawab) return; dijawab = true;
          var ok = teks === k.pilihan[0];
          if (ok) { benar++; tandai('k:' + k.id); } else salah.push(k);
          tombolTombol.forEach(function (o) { if (o.textContent === k.pilihan[0]) o.classList.add('ak-benar'); });
          if (!ok) b.classList.add('ak-salah');
          sebab.textContent = (ok ? '✓ Benar. ' : '✗ Belum tepat. ') + k.sebab;
          lanjut.hidden = false; lanjut.focus();
        });
        isi.appendChild(b); return b;
      });
      isi.append(sebab, lanjut);
    })();
  }

  /* Kartu soal yang menempel saat latihan di layar. Ikut pindah ke dalam dialog yang sedang terbuka supaya tetap bisa ditekan. */
  var kartu, hasil, bantuan, ciut = false, sorot = false;
  function buatKartu(s) {
    kartu = el('div'); kartu.id = 'akKartu'; kartu.setAttribute('role', 'region'); kartu.setAttribute('aria-label', 'Soal latihan');
    var badan = el('div');
    var judul = tombol('ak-judul', '✎ ' + s.judul + '  ▾', function () { ciut = !ciut; badan.hidden = ciut; judul.textContent = '✎ ' + s.judul + (ciut ? '  ▴' : '  ▾'); });
    judul.style.cssText = 'width:100%;text-align:left;font-weight:700;border:0;background:none;padding:0';
    hasil = el('p'); hasil.setAttribute('role', 'status'); hasil.style.fontWeight = '600';
    bantuan = el('p', '', s.bantu); bantuan.hidden = true;
    var ly = LAYAR.filter(function (x) { return x.peran === s.peran; }), next = ly[ly.indexOf(s) + 1];
    var lanjut = tombol('ak-utama', next ? 'Soal berikutnya' : 'Selesai latihan', function () { if (next) mulaiLayar(next); else akhiri(); });
    lanjut.hidden = true;
    var baris = el('div', 'ak-baris');
    baris.append(
      tombol('ak-utama', 'Periksa jawaban', function () {
        var salah = s.periksa(T().daftar());
        hasil.textContent = salah ? '✗ ' + salah : '✓ Benar!';
        lanjut.hidden = !!salah;
        if (!salah) tandai('l:' + s.id);
      }),
      tombol('', 'Bantuan', function () { bantuan.hidden = !bantuan.hidden; sorot = !bantuan.hidden; }),
      tombol('', 'Ulang', function () { mulaiLayar(s); }),
      tombol('', 'Akhiri', akhiri),
      lanjut
    );
    badan.append(el('p', '', s.cerita), bantuan, hasil, baris);
    kartu.append(judul, badan);
  }
  function jaga() {
    if (T() && !T().latihan()) tulis(sessionStorage, KUNCI, null); /* latihan sudah berakhir: soal jangan muncul lagi nanti */
    var s = aktif();
    if (!s || !window.MTO_ADMIN) { if (kartu) kartu.remove(); return; }
    document.body.classList.add('ak-ada');
    gaya();
    if (!kartu) buatKartu(s);
    var buka = document.querySelectorAll('dialog[open]:not(.tur):not(.ak)'), rumah = buka.length ? buka[buka.length - 1] : document.body;
    if (kartu.parentNode !== rumah) rumah.appendChild(kartu);
    document.querySelectorAll('.ak-sorot').forEach(function (e) { e.classList.remove('ak-sorot'); });
    if (sorot) s.sorot.forEach(function (q) { document.querySelectorAll(q).forEach(function (e) { e.classList.add('ak-sorot'); }); });
  }
  setInterval(jaga, 500);

  window.MTO_AKADEMI = {
    ada: function () { return !!peranSendiri(); },
    buka: function (opsi) { lain = opsi || {}; peranPilih = null; beranda(); },
    data: { pelajaran: PELAJARAN, kasus: KASUS, layar: LAYAR }
  };
})();
