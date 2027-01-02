/* Saldo kas per rekening dan "Gaji Owner" (halaman Arus Kas), serta panduan fitur baru (Beranda Owner).
 * Setiap fitur baru untuk Pembina wajib ditambahkan ke daftar BARU di bawah (lihat CLAUDE.md). */
(function () {
  'use strict';
  /* id unik; "sasaran" = unsur yang disorot tombol "Tunjukkan"; "halaman" = tautan bila fitur ada di halaman lain. */
  var BARU = [
    { id: 'arus-kas', tanggal: '3 Jan 2027', judul: 'Arus Kas: halaman khusus uang usaha', letak: 'Menu → Lainnya (titik tiga) → Arus Kas', halaman: '#kas', langkah: [
      'Angka paling atas: uang di rekening dikurangi semua yang harus dibayar sampai honor berikutnya. Merah berarti kurang.',
      'Lihat "Yang perlu dilakukan", lalu kerjakan dari nomor 1. Isinya berubah sendiri mengikuti data.',
      'Mencatat utang: di kartu "Utang" tekan "Catat utang", isi nama, jumlah, dan jatuh tempo. Membayar atau mencicil: tekan "Bayar". Saldo rekening ikut berkurang.',
      'Membayar iklan atau langganan: "Catat transaksi lain", pilih jenisnya. Salah catat? Buka "Transaksi sejak dicocokkan", lalu "Hapus".',
      'Seminggu sekali tekan "Cocokkan" di tiap rekening. Tanpa itu, angka di atas bisa meleset.'] },
    { id: 'arah-target', tanggal: '2 Jan 2027', judul: 'Target & Strategi: target besar dan pecahannya', letak: 'Menu → Target → tab Target dan Tim', halaman: '#arah', langkah: [
      'Kotak paling atas menyebut satu hal yang paling tertinggal dan berapa yang harus dikejar per hari.',
      'Mengubah target: di "Target per bulan", tekan omzetnya, isi angka baru, lalu "Simpan target". Target peserta baru, calon peserta, dan biaya iklan ikut menyesuaikan.',
      'Mengubah cara pecahannya: buka "Cara target dipecah", ganti angkanya, lalu "Simpan rumus".',
      'Target tiap orang ada di tab "Tim". Setiap admin hanya melihat targetnya sendiri di halaman Tugas.'] },
    { id: 'arah-iklan', tanggal: '2 Jan 2027', judul: 'Tabel iklan per siklus dan per hari', letak: 'Menu → Target → tab Iklan', halaman: '#arah', langkah: [
      'Lihat kotak atas: aman, tahan dulu, atau kurangi anggaran.',
      'Tekan tanggal siklus untuk melihat angka hariannya. Geser tabel ke samping untuk kolom lainnya.',
      'Anggaran iklan di Beranda mengikuti roadmap ini. Mengubahnya: ganti target omzet di tab Target, atau biaya per calon peserta di "Cara target dipecah".',
      'Biaya harian tercatat sendiri. Kalau kosong atau berbeda dari Ads Manager, tekan angkanya, isi, lalu "Simpan biaya". Kosongkan untuk kembali otomatis.'] },
    { id: 'arah-suara', tanggal: '2 Jan 2027', judul: 'Kritik, saran, dan alasan batal', letak: 'Menu → Target → tab Kritik & saran', halaman: '#arah', langkah: [
      'Peserta, pengajar, dan tim mengirimnya lewat tombol "Lapor", lalu "Kritik / saran".',
      'Tekan "Tanggapi" untuk membalas. Balasannya terbaca oleh pengirim di "Laporan saya".',
      'Layak dikerjakan? Tekan "Jadikan inovasi" supaya masuk antrean.',
      'Alasan calon peserta batal dan peserta berhenti juga terkumpul di sini.'] },
    { id: 'arah-inovasi', tanggal: '2 Jan 2027', judul: 'Antrean inovasi', letak: 'Menu → Target → tab Inovasi', halaman: '#arah', langkah: [
      'Paling banyak dua yang dikerjakan bersamaan. Sisanya menunggu di antrean.',
      'Menambah: tekan "+ Inovasi baru", isi, lalu "Masukkan antrean".',
      'Sebelum "Mulai kerjakan", tulis minimal 3 langkah beserta orang dan tenggatnya.',
      'Centang langkah yang selesai. Yang lewat tenggat berwarna merah.'] },
    { id: 'invoice-guru', tanggal: '2 Jan 2027', judul: 'Invoice untuk guru', letak: 'Halaman guru → Mukafaah → kartu periode → Invoice', halaman: 'profil.html', langkah: [
      'Guru membuka Mukafaah, lalu menekan "Invoice" di kartu periodenya.',
      'Tekan "Unduh PDF / cetak", lalu pilih "Simpan sebagai PDF".',
      'Angkanya sama dengan kartu Mukafaah. Mengubahnya lewat data murid atau koreksi, bukan di invoice.'] },
    { id: 'link-tanya', tanggal: '2 Jan 2027', judul: 'Link balasan untuk DM dan komentar iklan', letak: 'mahkotatahfizh.com/tanya', halaman: 'tanya', langkah: [
      'Ada yang bertanya lewat DM atau komentar iklan: balas dengan link mahkotatahfizh.com/tanya.',
      'Orangnya mengisi nama, nomor HP, dan email, lalu WhatsApp admin yang mendapat giliran terbuka. Datanya masuk ke daftar lead admin itu.',
      'Untuk bio Instagram atau TikTok, pakai mahkotatahfizh.com/tanya?dari=bio, supaya tidak ikut terhitung dari iklan.',
      'Mencoba sendiri akan tercatat sebagai lead sungguhan. Mengubah tulisan atau isiannya: minta lewat Claude.'] },
    { id: 'koreksi-acc', tanggal: '2 Jan 2027', judul: 'ACC koreksi mukafaah tanpa bukti transfer', letak: 'Keuangan → Koreksi', halaman: 'keuangan.html#koreksi', langkah: [
      'Periode yang belum ditransfer: tekan "ACC, masukkan ke total". Lihat dulu daftar yang sudah terhitung, cek nominalnya, lalu tekan "ACC". Total gaji guru itu langsung naik.',
      'Kalau murid yang kurang sudah ditambahkan ke datanya, total naik sendiri. Tekan "Data murid sudah dibetulkan", jangan di-ACC lagi.',
      'Periode yang sudah ditransfer: transfer selisihnya, lalu tekan "Sudah ditransfer: unggah bukti".',
      'Salah ACC? Tekan "Batalkan ACC" selama periodenya belum ditandai ditransfer.'] },
    { id: 'ttd-pembina', tanggal: '2 Jan 2027', judul: 'Tanda tangan Anda di surat kesepakatan', letak: 'Dashboard → Tugas → kartu Kesepakatan staf', halaman: '#tugas', langkah: [
      'Di surat berstatus "Menunggu persetujuan Pembina", tekan "Periksa", baca isinya, lalu tekan "Setujui". Tanda tangan Anda langsung tercantum di kolom Pihak Pertama.',
      'Tekan "Cetak / PDF" untuk menyimpan surat yang memuat kedua tanda tangan. Staf melihat surat yang sama.',
      'Tanda tangannya sama dengan yang di sertifikat. Surat yang sudah disetujui tidak berubah bila tanda tangan itu diganti.',
      'Mengganti gambar tanda tangan: minta lewat Claude.'] },
    { id: 'tanya-bug', tanggal: '1 Jan 2027', judul: 'Tanya orang yang tepat soal laporan bug', letak: 'Tombol Lapor → Laporan saya', halaman: 'admin.html?laporan=1', langkah: [
      'Buka sebuah laporan, tekan "Tanya seseorang". Pilih yang melapor, Idris (peserta lama), Rahadi (pendaftaran peserta baru), atau pengajar lain.',
      'Tulis pertanyaannya, lalu "Kirim pertanyaan". Kartunya muncul di halaman orang itu dan ia mendapat notifikasi.',
      'Ia bisa mengetik jawaban, atau menekan "Saya tidak tahu" lalu meneruskannya. Bila tidak ada yang tahu, pertanyaannya kembali ke Anda.',
      'Salah orang? Tekan "Tanya lagi / tanya orang lain": pertanyaan baru menggantikan yang lama. Yang belum menjawab diingatkan setelah 12 jam, paling banyak 2 kali.'] },
    { id: 'kartu-laporan', tanggal: '1 Jan 2027', judul: 'Kartu pemberitahuan laporan bug', letak: 'Beranda, paling atas', langkah: [
      'Bila ada laporan bug baru, muncul kartu "Laporan baru dari …". Tekan "Buka laporan" untuk melihat dan menjawabnya.',
      'Untuk memberi tahu pelapor: di laporan itu pilih status, tulis balasan, lalu tekan "Simpan". Pelapor melihat kartu berisi balasan Bapak.',
      'Kartu hilang di perangkat itu setelah tombolnya ditekan. Lebih dari 3 kartu diringkas di "Lihat semua laporan".',
      'Mengubah jumlah kartu atau isinya: minta lewat Claude.'] },
    { id: 'bimbel-mapel', tanggal: '1 Jan 2027', judul: 'Bimbel 100 dikelompokkan per mata pelajaran', letak: 'Switch Account → Bimbel 100', halaman: 'bimbel100.html', langkah: [
      'Tekan mata pelajaran (Pengetahuan Alam, Fikih, Sirah Nabi, Matematika), lalu pilih pelajarannya.',
      'Tekan "Semua mata pelajaran" untuk kembali.',
      'Tajwid masih "Segera hadir" sampai materinya dikirim. Menambah pelajaran atau soal: kirim materinya lewat Claude.'] },
    { id: 'harta-karun', tanggal: '1 Jan 2027', judul: 'Pencarian Harta Karun untuk anak', letak: 'Switch Account → Bimbel 100 → Pencarian Harta Karun', halaman: 'bimbel100.html', langkah: [
      'Minta anak menunggu di ruangan lain. Buka Pencarian Harta Karun, tekan "Siapkan permainan", lalu jawab hitungan untuk orang tua.',
      'Hapus centang benda yang tidak ada di rumah. Salin 6 kode ke kertas, gunting, lalu sembunyikan sesuai nomor dan tempat yang tertulis. Taruh juga hadiahnya.',
      'Centang semuanya, tekan "Mulai! Serahkan ke anak". Mainkan di HP dan browser yang sama.',
      'Mengganti tempat: tekan "Ganti tempat" sebelum mulai. Lupa tempatnya saat bermain: tekan "Untuk orang tua: lihat kunci".',
      'Menambah tempat atau petunjuk baru: minta lewat Claude.'] },
    { id: 'kas-otomatis', tanggal: '31 Des 2026', judul: 'Kas berkurang dan bertambah otomatis', letak: 'Menu → Arus Kas → Rekening dan transaksi', halaman: '#kas', langkah: [
      'Saldo = angka terakhir yang Bapak cocokkan, ditambah pendaftaran lunas, dikurangi honor, gaji, bonus, rapat, dan Gaji Owner yang tercatat sesudahnya.',
      'Buka "Transaksi sejak dicocokkan". Tertulis "(dianggap)" berarti rekeningnya tidak tercatat, jadi dipakai BSI. Tekan "Ubah" bila dibayar dari rekening lain.',
      'Iklan, biaya bank, atau pindah uang antar rekening: tekan "Catat transaksi lain".',
      'Seminggu sekali buka aplikasi bank, lalu tekan "Cocokkan" di tiap rekening. Selisih berarti ada yang belum tercatat.',
      'Finance juga bisa memilih rekening asal di Keuangan → tab Kas keluar.'] },
    { id: 'konfirmasi-jadwal', tanggal: '1 Jan 2027', judul: 'Konfirmasi jadwal pengajar tiap bulan', letak: 'Menu bawah, tombol Online → Keaktifan pengajar', halaman: '#online', langkah: [
      'Buka halaman Online, geser ke "Keaktifan pengajar". Paling atas ada jumlah pengajar yang sudah mengonfirmasi jadwal bulan ini.',
      'Di bawah nama tiap pengajar tertulis statusnya: sudah cocok atau belum, berapa murid tanpa jam, dan berapa jam kosongnya.',
      'Tekan "Salin pengingat untuk grup WhatsApp", lalu tempel di grup. Isinya ajakan dan nama yang belum.',
      'Pengajar mendapat 100 XP sekali sebulan. Syaratnya: semua murid yang sedang belajar punya jam, dan jam kosongnya terisi atau ia menyatakan sedang penuh.',
      'Mengubah besar XP atau tanggal pengingat: minta lewat Claude.'] },
    { id: 'tahniah-medsos', tanggal: '31 Des 2026', judul: 'Daftar tahniah hafalan untuk Admin Medsos', letak: 'Ganti akun → Harits (Admin Medsos) → tab Tahniah', halaman: '#tugas', langkah: [
      'Buka panel Admin Medsos, tekan tab "Tahniah". Pilihan "Belum diposting" berisi murid yang juz dan predikatnya tercatat, 10 murid per tampilan; tekan "Tampilkan 10 lagi" untuk berikutnya.',
      'Tekan "Salin ucapan", tempel di Instagram, lalu setelah tayang tekan "Tandai sudah diposting".',
      'Tab "Perlu dicek" jangan diposting dulu: tanyakan pengajarnya.',
      'Menambah atau membetulkan data: minta lewat Claude.'] },
    { id: 'peringkat-guru', tanggal: '1 Jan 2027', judul: 'Peringkat keaktifan pengajar', letak: 'Menu bawah, tombol Online → Keaktifan pengajar', halaman: '#online', langkah: [
      'Buka halaman Online, geser ke bagian "Keaktifan pengajar". Semua pengajar urut dari paling aktif sampai yang belum aktif sama sekali.',
      'XP bertambah sendiri: lapor sesi 10 sampai 20, murid daftar ulang lunas 40, lulus latihan 25, buka website 5 per hari, hubungi murid lama 5.',
      'Peringkat "Bulan ini" mulai dari nol setiap tanggal 1. Total tetap ada di "Semua waktu".',
      'Guru melihat 10 teratas dan posisinya sendiri di menu Peringkat. Nama yang belum aktif tidak tampil ke guru lain.',
      'Mengubah besar XP atau aturannya: minta lewat Claude.'] },
    { id: 'sertifikat-juz', tanggal: '31 Des 2026', judul: 'Sertifikat juz langsung jadi', letak: 'Peserta → Sertifikat murid', halaman: '#murid', langkah: [
      'Guru membuatnya sendiri: kartu murid → "Sertifikat juz" → pilih juz dan predikat (minimal Jayyid) → "Buat sertifikat" → unduh atau kirim WhatsApp.',
      'Tanda tangan Bapak tercetak otomatis. Pencapaian murid untuk juz itu ikut terisi 20 halaman.',
      'Melihat semua sertifikat: menu Peserta, tekan "Sertifikat murid".',
      'Ada yang salah? Tekan "Batalkan" dan tulis alasannya. QR sertifikat itu langsung menampilkan "dibatalkan", lalu guru bisa membuat ulang.',
      'Mengubah desain atau aturan predikat: minta lewat Claude.'] },
    { id: 'hrd-guru', tanggal: '31 Des 2026', judul: 'HRD: daftar guru, edit, dan nonaktifkan', letak: 'Halaman HRD → Pelamar → kartu stok guru', halaman: 'hrd.html', langkah: [
      'Tekan "Ikhwan siap", "Akhwat siap", atau "Lihat semua guru".',
      'Tekan nama guru untuk melihat murid, jadwal, jam kosong, dan catatan. "Edit data" untuk mengubah, lalu "Simpan perubahan".',
      'Guru batal ikut: "Nonaktifkan pengajar", pilih alasan, "Ya, nonaktifkan". Salah tekan? Buka tab Nonaktif lalu "Aktifkan lagi".',
      'Guru yang masih punya murid hanya bisa dinonaktifkan Owner. Nama dan email tidak bisa diubah dari halaman ini.'] },
    { id: 'hrd-seleksi', tanggal: '31 Des 2026', judul: 'Panel HRD: stok guru dan tahap seleksi', letak: 'Halaman HRD → Pelamar', halaman: 'hrd.html', langkah: [
      'Lihat kartu paling atas: jumlah guru yang belum punya murid dibanding target. Kurang dari target = iklan harus jalan.',
      'Mengubah target: buka "Rincian dan tindakan", tekan "Ubah target".',
      '"Perlu tindakan" berisi calon yang melewati batas waktu SOP. Tekan namanya, hubungi lewat WA, lalu tekan "Lanjut ke" tahap berikutnya.',
      'Salah pindah tahap? Buka calon itu, pilih "Koreksi tahap".',
      'Staf HRD berlatih lewat tombol "Panduan" di kepala halaman: 14 contoh soal dengan data karangan. Isinya diubah di js/latihan-hrd.js.'] },
    { id: 'closing-wajib-bukti', tanggal: '31 Des 2026', judul: 'Tandai Closing wajib unggah bukti transfer', letak: 'Deal Maker → Follow Up → Tandai Closing', langkah: [
      'Buka tampilan Deal Maker, tekan "Tandai Closing" di kartu peserta.',
      'Tekan "Unggah bukti transfer", pilih foto atau PDF, lalu "Simpan Closing & After Sales".',
      'Sesudah tersimpan muncul keterangan apakah sinyal Purchase sudah sampai ke Meta (Pixel).',
      'Salah file sebelum disimpan? Tekan "Ganti file". Deal Maker bisa berlatih di soal "Closing: kirim ke After Sales".'] },
    { id: 'kelas-lanjut-otomatis', tanggal: '30 Des 2026', judul: 'Bayar tercatat, honor guru ikut terhitung', letak: 'Halaqoh → pilih periode → Murid', langkah: [
      'Catat daftar ulang murid seperti biasa. Paling lama 5 menit kemudian murid masuk kelas gurunya dan honor guru bertambah sendiri.',
      'Gurunya mengikuti guru terakhir murid itu. Kelas periode berikutnya dibuka 7 hari sebelum mulai.',
      'Kalau gurunya belum jelas atau honornya sudah lunas, murid tidak dimasukkan diam-diam. Bapak dapat notifikasi untuk memutuskan.'] },
    { id: 'bonus-dm-finance', tanggal: '31 Des 2026', judul: 'Catat transfer bonus Deal Maker', letak: 'Keuangan → tab Tim', langkah: [
      'Mulai tanggal 10, bonus siklus sebelumnya muncul di kartu tiap Deal Maker.',
      'Tekan "Transfer & unggah bukti", salin nominal dan rekening, transfer, lalu unggah buktinya.',
      'Deal Maker mendapat notifikasi dan melihat buktinya di halaman Gaji & Bonus.',
      'Salah catat? Buka "Riwayat bonus" di kartu itu, lalu tekan "Batalkan tanda" (hanya Pembina).'] },
    { id: 'sesi-ikut-sholat', tanggal: '31 Des 2026', judul: 'Jam sesi staf mengikuti waktu sholat', letak: 'Tugas → Absen per sesi (di akun staf)', langkah: [
      'Sesi Ba\'da Maghrib mulai minimal 20 menit setelah Maghrib dan selesai sebelum Isya. Jamnya berubah sendiri setiap hari.',
      'Sesi Siang selesai lebih awal bila Ashar masuk sebelum pukul 14.50. Sesi Pagi, Sore, dan Ba\'da Isya tetap.',
      'Acuan waktunya Sleman, Yogyakarta. Untuk mengganti kota atau jeda 20 menit, minta lewat Claude.'] },
    { id: 'du-ikut-periode', tanggal: '30 Des 2026', judul: 'Daftar ulang otomatis masuk periode berikutnya', letak: 'Halaqoh → pilih periode → Murid', langkah: [
      'Murid yang sudah daftar ulang tampil di setiap periode yang dibayar. Contoh: bayar 3 bulan, namanya ada di 3 periode berikutnya.',
      'Pilih periode di atas (misalnya P78), lalu cari namanya di kotak pencarian.',
      'Bukti transfer dihitung untuk periode yang tanggal mulainya paling dekat dengan tanggal transfer.',
      'Belum muncul? Buka Detail murid itu, lalu tekan "Daftar ulang" untuk mencatatnya.'] },
    { id: 'siapa-online', tanggal: '30 Des 2026', judul: 'Halaman Siapa Online', letak: 'Menu bawah, tombol Online', sasaran: 'a[href="#online"]', langkah: [
      'Lihat admin dan pengajar yang sedang membuka aplikasi.',
      'Rekap tersedia untuk hari ini, 7 hari, dan 30 hari. Tombol Masalah sekarang ada di Lainnya.'] },
    { id: 'latihan-admin', tanggal: '30 Des 2026', judul: 'Latihan praktik After Sales dan Deal Maker', letak: 'Tombol Panduan di kanan atas', sasaran: '#mtoPanduan', langkah: [
      'Pindah ke tampilan After Sales atau Deal Maker lewat Switch, lalu tekan Panduan. Di tampilan Pembina sendiri tidak ada latihan.',
      'Praktik dipandu tombol demi tombol, lalu coba sendiri. Data contoh, tidak ada yang disimpan.',
      'Mengubah isi latihan: minta ke Claude, berkasnya js/latihan-admin.js.',
      'Nilai latihan tersimpan di HP masing-masing, jadi belum bisa dilihat dari akun Pembina.'] },
    { id: 'saldo-kas', tanggal: '29 Des 2026', judul: 'Saldo kas per rekening', letak: 'Menu → Arus Kas → Rekening dan transaksi', halaman: '#kas', langkah: [
      'Buka aplikasi bank atau e-wallet, lihat saldonya.',
      'Di "Rekening dan transaksi", tekan "Isi saldo" atau "Cocokkan" pada rekening itu, ketik angkanya, lalu Simpan.',
      'Rekening yang tidak dipakai: buka "Cocokkan" lalu "Sembunyikan". Rekening baru: "Tambah rekening".',
      'Cocokkan saldo seminggu sekali.'] },
    { id: 'diambil-pembina', tanggal: '29 Des 2026', judul: 'Catat gaji owner', letak: 'Menu → Arus Kas → Gaji Owner', halaman: '#kas', langkah: [
      'Setiap mengambil gaji atau memakai uang Mahkota untuk keperluan pribadi, tekan "Catat gaji owner".',
      'Isi tanggal, jumlah, rekening, dan keperluan, lalu Simpan.',
      'Salah isi: tekan "Hapus" pada baris itu, lalu catat ulang.'] },
    { id: 'aturan-dm', tanggal: '29 Des 2026', judul: 'Ketentuan dan bonus Deal Maker', letak: 'Halaman Tim (HRD) → Surat Kesepakatan', halaman: 'hrd.html', langkah: [
      'Buka halaman Tim, pilih orangnya, bagian Surat Kesepakatan.',
      'Setelah orang itu tanda tangan, periksa lalu tekan setujui.',
      'Mengubah isi: tawarkan dokumen baru dari templat "Ketentuan & bonus Deal Maker" (magang, trial, atau tetap). Versi lama tersimpan sebagai arsip.'] }
  ];
  var sb, D = null, buka = null, awal = null, bukaDaftar = false, KUNCI = 'mto_baru_dilihat';
  function el(t, k, x) { var e = document.createElement(t); if (k) e.className = k; if (x != null) e.textContent = x; return e; }
  function rp(n) { return (n < 0 ? '−' : '') + 'Rp' + Math.abs(Number(n) || 0).toLocaleString('id-ID'); }
  function tgl(s) { return new Date(s + 'T12:00:00+07:00').toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' }); }
  function angka(s) { var t = String(s).trim().replace(/[.,]\d{1,2}$/, '').replace(/[^0-9]/g, ''); /* sen dibuang */ return t ? Number(t) : null; }
  function tombol(teks, fn, utama) { var b = el('button', utama ? 'ob-tombol' : 'sk-kecil', teks); b.type = 'button'; b.onclick = fn; return b; }
  function baris(judul, ket, nilai, aksi) {
    var d = el('div', 'sk-baris'), k = el('span', 'sk-k', judul); if (ket) k.appendChild(el('small', null, ket)); d.appendChild(k);
    if (nilai != null) d.appendChild(el('b', null, nilai)); if (aksi) d.appendChild(aksi); return d;
  }
  function kirim(nama, arg, pesan) {
    /* Tombol dimatikan selama menyimpan, supaya tekan dua kali tidak tercatat dua kali. */
    var f = pesan.closest('form'), t = f ? f.querySelectorAll('button') : [], mati = function (v) { t.forEach(function (b) { b.disabled = v; }); };
    if (t.length && t[0].disabled) return; mati(true); pesan.textContent = 'Menyimpan…';
    sb.rpc(nama, arg).then(function (x) { if (x.error) { mati(false); pesan.textContent = 'Belum tersimpan: ' + x.error.message; return; } buka = null; awal = null; muat(); },
      function () { mati(false); pesan.textContent = 'Koneksi terputus. Muat ulang halaman dan periksa dulu sebelum menyimpan lagi.'; });
  }
  function isian(label, tipe, nilai) {
    var l = el('label', null, label), i = el(tipe === 'select' ? 'select' : 'input'); if (tipe !== 'select') { i.type = tipe === 'angka' ? 'text' : tipe; if (tipe === 'angka') i.inputMode = 'numeric'; if (nilai != null) i.value = nilai; }
    l.appendChild(i); return { l: l, i: i };
  }
  function formulir(bidang, simpan, lain) {
    var f = el('form', 'sk-form'), p = el('p', 'sk-pesan'); p.setAttribute('role', 'status'); bidang.forEach(function (b) { f.appendChild(b.l); });
    var a = el('div', 'sk-aksi'), s = el('button', 'ob-tombol', 'Simpan'); s.type = 'submit'; a.appendChild(s); a.appendChild(tombol('Batal', function () { buka = null; awal = null; gambar(); })); if (lain) a.appendChild(lain(p));
    f.appendChild(a); f.appendChild(p); f.onsubmit = function (e) { e.preventDefault(); simpan(p); }; return f;
  }
  function gambar() {
    var k = document.getElementById('obSaldo'); if (!k || !D) return; k.textContent = '';
    var total = 0, kosong = 0, rek = D.rekening || [], mutasi = D.mutasi || [];
    k.appendChild(el('h3', 'ob-sub', 'Saldo per rekening (perkiraan otomatis)'));
    rek.forEach(function (r) {
      var ada = r.saldo != null; if (ada) total += Number(r.saldo); else kosong++;
      var id = 'r' + r.id, ket = !ada ? 'belum diisi' : 'dicocokkan ' + tgl(r.tanggal);
      if (ada && r.masuk) ket += ' · masuk ' + rp(r.masuk);
      if (ada && r.keluar) ket += ' · keluar ' + rp(r.keluar);
      var h = baris(r.nama, ket, ada ? rp(r.saldo) : '—', tombol(ada ? 'Cocokkan' : 'Isi saldo', function () { buka = id; gambar(); }));
      if (ada && r.saldo < 0) h.classList.add('sk-kurang');
      k.appendChild(h);
      if (buka === id) {
        var n = isian('Saldo ' + r.nama + ' di aplikasi bank sekarang (Rp)', 'angka', ada && r.saldo >= 0 ? r.saldo : null);
        k.appendChild(formulir([n], function (p) { var v = angka(n.i.value); if (v == null) { p.textContent = 'Isi angkanya dulu.'; return; } kirim('kas_saldo_simpan', { p_rekening: r.id, p_saldo: v }, p); },
          function (p) { return tombol('Sembunyikan rekening', function () { kirim('kas_rekening_atur', { p_nama: r.nama, p_aktif: false }, p); }); }));
        n.i.focus();
      }
    });
    k.appendChild(baris('Total saldo', kosong ? kosong + ' rekening belum diisi' : '', kosong === rek.length ? '—' : rp(total)));
    var tanpaNominal = mutasi.filter(function (x) { return x.jumlah == null; }).length;
    var tanpaRek = mutasi.filter(function (x) { return x.rekening_id == null; }).length;
    if (tanpaNominal || tanpaRek) {
      var w0 = el('p', 'sk-pesan', 'Saldo belum lengkap: ' + [tanpaNominal ? tanpaNominal + ' transaksi tanpa nominal' : '', tanpaRek ? tanpaRek + ' transaksi tanpa rekening' : ''].filter(Boolean).join(', ') + '. Lihat daftar di bawah.');
      k.appendChild(w0);
    }
    if (buka === 'baru') {
      var nm = isian('Nama rekening atau e-wallet', 'text');
      k.appendChild(formulir([nm], function (p) { kirim('kas_rekening_atur', { p_nama: nm.i.value, p_aktif: true }, p); })); nm.i.focus();
    } else k.appendChild(tombol('Tambah rekening', function () { buka = 'baru'; gambar(); }));
    gambarMutasi(k, rek, mutasi);

    var am = D.ambil || {}, a = el('div'); a.id = 'obAmbil'; k.appendChild(a);
    a.appendChild(el('h3', 'ob-sub', 'Gaji Owner'));
    a.appendChild(baris('Siklus ini', tgl(D.mulai) + ' – ' + tgl(D.akhir), rp(am.siklus)));
    a.appendChild(baris('Siklus sebelumnya', '', rp(am.lalu)));
    if (buka === 'ambil') {
      var t = isian('Tanggal', 'date', D.hari_ini), j = isian('Jumlah (Rp)', 'angka'), s = isian('Dari rekening', 'select'), c = isian('Untuk apa', 'text');
      t.i.max = D.hari_ini; s.i.appendChild(new Option('Tidak disebutkan', '')); rek.forEach(function (r) { s.i.appendChild(new Option(r.nama, r.id)); });
      a.appendChild(formulir([t, j, s, c], function (p) {
        var v = angka(j.i.value); if (!v) { p.textContent = 'Isi jumlahnya dulu.'; return; }
        kirim('kas_ambil_simpan', { p_tanggal: t.i.value, p_jumlah: v, p_rekening: s.i.value ? Number(s.i.value) : null, p_catatan: c.i.value }, p);
      })); j.i.focus();
    } else a.appendChild(tombol('Catat gaji owner', function () { buka = 'ambil'; gambar(); }, true));
    (am.rinci || []).slice(0, 20).forEach(function (x) {
      var p = el('p', 'sk-pesan');
      a.appendChild(baris(x.catatan || 'Tanpa keterangan', tgl(x.tanggal) + (x.rekening ? ' · ' + x.rekening : ''), rp(x.jumlah), tombol('Hapus', function () {
        if (window.confirm('Hapus catatan ' + rp(x.jumlah) + ' tanggal ' + tgl(x.tanggal) + '?')) kirim('kas_ambil_hapus', { p_id: x.id }, p);
      }))); a.appendChild(p);
    });
  }
  function pilihan(label, daftar, nilai) {
    var p = isian(label, 'select'); daftar.forEach(function (d) { p.i.appendChild(new Option(d[1], d[0])); }); if (nilai != null) p.i.value = nilai; return p;
  }
  function gambarMutasi(k, rek, mutasi) {
    var opsi = rek.map(function (r) { return [r.id, r.nama]; });
    var d = el('details', 'sk-mutasi'); d.open = bukaDaftar; d.ontoggle = function () { bukaDaftar = d.open; };
    d.appendChild(el('summary', null, 'Transaksi sejak dicocokkan (' + mutasi.length + ')'));
    mutasi.forEach(function (x) {
      var id = 'm' + x.sumber + x.kunci, manual = x.sumber === 'catat' || x.sumber === 'pindah', p = el('p', 'sk-pesan'), aksi = null;
      var ket = tgl(x.tanggal) + ' · ' + (x.rekening || 'rekening belum dipilih') + (x.tertulis || x.sumber === 'owner' ? '' : ' (dianggap)');
      if (manual) aksi = tombol('Hapus', function () { if (window.confirm('Hapus catatan ini?')) kirim('kas_catat_hapus', { p_id: Number(x.kunci) }, p); });
      else if (x.sumber !== 'owner') aksi = tombol(x.jumlah == null ? 'Isi nominal' : 'Ubah', function () { buka = id; gambar(); });
      d.appendChild(baris(x.ket, ket, x.jumlah == null ? '?' : (x.jumlah > 0 ? '+' : '') + rp(x.jumlah), aksi)); d.appendChild(p);
      if (buka !== id) return;
      var s = pilihan('Rekening', opsi, x.rekening_id), j = x.jumlah == null || x.isian ? isian('Nominal sesuai bukti transfer (Rp)', 'angka', x.jumlah == null ? null : Math.abs(x.jumlah)) : null;
      d.appendChild(formulir(j ? [j, s] : [s], function (p2) {
        var v = j ? angka(j.i.value) : null; if (j && !v) { p2.textContent = 'Isi nominalnya dulu.'; return; }
        kirim('kas_asal_atur', { p_sumber: x.sumber, p_kunci: x.kunci, p_rekening: s.i.value ? Number(s.i.value) : null, p_jumlah: v }, p2);
      }));
    });
    k.appendChild(d);
    if (buka !== 'catat') { k.appendChild(tombol('Catat transaksi lain', function () { awal = null; buka = 'catat'; gambar(); })); return; }
    var jn = pilihan('Jenis', [['iklan', 'Bayar iklan'], ['langganan', 'Bayar langganan'], ['keluar', 'Pengeluaran lain (biaya bank, dll.)'], ['pindah', 'Pindah antar rekening'], ['masuk', 'Pemasukan di luar pendaftaran']]);
    var t = isian('Tanggal', 'date', D.hari_ini), jm = isian('Jumlah (Rp)', 'angka'), dari = pilihan('Rekening', opsi), ke = pilihan('Ke rekening', opsi), c = isian('Untuk apa', 'text');
    var lg = pilihan('Langganan yang mana', [['', 'Tidak ada di daftar']].concat((window.MTO_ARUS ? window.MTO_ARUS.rutin() : []).map(function (r) { return [r.id, r.nama]; })));
    t.i.max = D.hari_ini; jn.i.onchange = function () { ke.l.hidden = jn.i.value !== 'pindah'; lg.l.hidden = jn.i.value !== 'langganan'; };
    if (awal) { jn.i.value = awal.jumlah < 0 ? 'keluar' : 'masuk'; t.i.value = awal.tanggal; t.i.max = awal.tanggal; jm.i.value = Math.abs(awal.jumlah); dari.i.value = awal.rekening_id; k.appendChild(el('p', 'sk-ket', 'Tanggalnya dibuat sebelum saldo terakhir dicocokkan, supaya saldo sekarang tidak terpotong lagi.')); }
    jn.i.onchange();
    k.appendChild(formulir([jn, lg, t, jm, dari, ke, c], function (p) {
      var v = angka(jm.i.value); if (!v) { p.textContent = 'Isi jumlahnya dulu.'; return; }
      var kat = jn.i.value === 'iklan' || jn.i.value === 'langganan' ? jn.i.value : null;
      kirim('kas_catat_simpan', { p_tanggal: t.i.value, p_jenis: kat ? 'keluar' : jn.i.value, p_kategori: kat, p_rutin: kat === 'langganan' && lg.i.value ? Number(lg.i.value) : null, p_jumlah: v, p_rekening: Number(dari.i.value), p_ke: jn.i.value === 'pindah' ? Number(ke.i.value) : null, p_catatan: c.i.value }, p);
    }));
  }
  function muat() {
    var k = document.getElementById('obSaldo'); if (!k || !sb) return;
    function gagal() { if (!D) k.textContent = 'Saldo kas belum dapat dimuat.'; if (window.MTO_ARUS) window.MTO_ARUS(sb, null); }
    sb.rpc('kas_ringkas').then(function (x) {
      if (x.error || !x.data || !x.data.rekening) { gagal(); return; }
      D = x.data; if (!buka) gambar(); /* jangan hapus isian yang sedang diketik */
      if (window.MTO_ARUS) window.MTO_ARUS(sb, D);
    }, gagal);
  }

  /* ---------- Panduan fitur baru ---------- */
  function dilihat() { try { return JSON.parse(localStorage.getItem(KUNCI)) || []; } catch (e) { return []; } }
  function tandai() { try { localStorage.setItem(KUNCI, JSON.stringify(BARU.map(function (x) { return x.id; }))); } catch (e) { /* abaikan */ } }
  function panduan() {
    var w = document.getElementById('obBaru'); if (!w || w.firstChild) return;
    var lama = dilihat(), belum = BARU.filter(function (x) { return lama.indexOf(x.id) < 0; }).length;
    w.textContent = '';
    var d = el('details', 'sk-baru'), s = el('summary', null, belum ? 'Fitur baru (' + belum + '): lihat panduannya' : 'Panduan fitur baru'); d.appendChild(s);
    if (belum) d.classList.add('sk-ada');
    d.ontoggle = function () { if (d.open) tandai(); };
    BARU.forEach(function (x) {
      var i = el('div', 'sk-item'); i.appendChild(el('b', null, x.judul)); i.appendChild(el('small', null, x.tanggal + ' · Letak: ' + x.letak));
      var o = el('ol'); x.langkah.forEach(function (l) { o.appendChild(el('li', null, l)); }); i.appendChild(o);
      i.appendChild(tombol('Tunjukkan', function () {
        if (x.halaman) { window.location.href = x.halaman; return; }
        var t = document.querySelector(x.sasaran); if (!t) return;
        d.open = false; t.scrollIntoView({ block: 'start', behavior: 'smooth' }); t.classList.add('sk-sorot'); setTimeout(function () { t.classList.remove('sk-sorot'); }, 3000);
      }));
      d.appendChild(i);
    });
    w.appendChild(d);
  }
  window.MTO_SALDO = function (klien) { sb = klien; panduan(); muat(); };
  /* Dari saran "tanpa catatan": formulir terisi dengan tanggal sehari sebelum pencocokan terakhir. */
  window.MTO_SALDO.catat = function (b) {
    var s = new Date(b.sampai + 'T12:00:00Z'); s.setUTCDate(s.getUTCDate() - 1);
    awal = { jumlah: Number(b.jumlah), rekening_id: b.rekening_id, tanggal: s.toISOString().slice(0, 10) }; buka = 'catat'; gambar();
    var f = document.querySelector('#obSaldo .sk-form'); if (f) f.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
})();
