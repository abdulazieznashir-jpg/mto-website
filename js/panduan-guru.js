/* Pusat panduan guru: folder per topik, langkah singkat per fitur, dan progres.
 * Dibuka dari tombol "Panduan" (js/tur.js). Menambah panduan cukup menambah baris di FOLDER.
 * Progres disimpan di perangkat ini (localStorage). Item dengan "misi" dianggap selesai setelah dilatih (js/contoh.js). */
(function () {
  'use strict';
  var AKTIF = '.gk-seg [data-tab="aktif"]', JADWAL = '.gk-seg [data-tab="jadwal"]', MK = '.gk-seg [data-tab="mukafaah"]';

  var FOLDER = [
    { id: 'mulai', ikon: '🚀', judul: 'Persiapan', ket: 'Akun, notifikasi, dan isi halaman', isi: [
      { id: 'halaman', judul: 'Kenali halaman guru', l: ['Angka di atas: murid aktif, yang belum daftar ulang, dan rata-rata hadir.', 'Tiga tab: **Murid saya**, **Jadwal**, **Mukafaah**.', 'Di bawah layar ada menu **Notifikasi**, **Saya**, dan **Pengaturan**.'], sorot: '.gk-stat' },
      { id: 'notif', judul: 'Nyalakan notifikasi di HP', notif: true, l: ['Tekan **Buka langkahnya**, lalu ikuti sesuai jenis HP Anda.'] },
      { id: 'akun', judul: 'Data diri dan kata sandi', l: ['Buka menu **Pengaturan** di bawah layar.', 'Di sana Anda bisa mengubah nama, nomor WhatsApp, dan kata sandi.', '**Keluar dari akun** ada di bagian bawah Pengaturan. Lakukan bila memakai HP orang lain.'] },
      { id: 'lapor-bug', judul: 'Melaporkan bug (aplikasi bermasalah)', l: ['Saat ada yang salah, **jangan pindah halaman**. Tekan tombol **Lapor** (🐞) di tepi kanan layar.', 'Gambar layar diambil otomatis. **Lingkari** bagian yang bermasalah, dan **Tutup data** yang tidak perlu dilihat.', 'Tulis apa yang terjadi dan seharusnya bagaimana, lalu **Kirim laporan**. Tidak perlu kirim lewat WhatsApp.', 'Titik merah di tombol berarti laporan Anda sudah ditanggapi. Tekan **Lapor**, lalu **Laporan saya** untuk membaca balasannya.'], sorot: '#mtoLapor' },
      { id: 'muat', judul: 'Data belum berubah?', l: ['Ketuk **mahkota atau judul di pojok kiri atas** untuk memuat ulang halaman.', 'Simpan dulu isian Anda sebelum memuat ulang.', 'Masih keliru? Buka **Pengaturan**, lalu **Bantuan**, dan hubungi admin.'] }
    ] },
    { id: 'murid', ikon: '👥', judul: 'Murid', ket: 'Kartu murid, catatan, dan daftar ulang', isi: [
      { id: 'kartu', judul: 'Membaca kartu murid', l: ['Bagian atas: nama, program, dan kelas.', 'Garis masa belajar menunjukkan sisa waktu periode.', 'Angka **Hadir**, **Rata nilai**, dan **Pertemuan** terisi dari laporan sesi Anda.', 'Kotak cari di atas daftar dipakai untuk mencari nama.'], sorot: '.gk-kartu', buka: AKTIF },
      { id: 'kelompok', judul: 'Sudah atau belum daftar ulang', l: ['**Sedang belajar**: periode murid masih berjalan.', '**Sudah daftar ulang**: sudah membayar, menunggu kelas baru dibuka.', '**Belum daftar ulang**: periode habis. Tekan **Ajak lagi via WA**; pesannya sudah disiapkan.', 'Bila menghubungi lewat cara lain, tekan **Tandai sudah dihubungi**.'], sorot: AKTIF, buka: AKTIF },
      { id: 'permintaan', judul: 'Permintaan murid baru', l: ['Kartu **Permintaan murid** muncul di atas daftar hanya bila ada yang meminta Anda.', 'Periksa hari dan jamnya.', '**Terima** bila sanggup: jam itu terisi untuk murid tersebut. **Tolak** bila tidak.'] },
      { id: 'catatan', judul: 'Isi catatan murid', misi: 'catatan', l: ['Di kartu murid tekan **Catatan**.', 'Isi target, level awal, predikat, dan catatan guru, lalu **Simpan**.'] },
      { id: 'detail', judul: 'Detail dan riwayat periode', l: ['Tekan **Detail** di kartu murid.', '**Ringkasan**: WhatsApp, jadwal, target, kehadiran, dan riwayat periode.', '**Sesi & progres**: semua laporan sesi.', '**Edit catatan**: mengubah data belajar.'], sorot: '.gk-kartu [data-aksi="detail"]', buka: AKTIF },
      { id: 'meet', judul: 'Link Google Meet dan WhatsApp', l: ['Buka **Detail**, lalu tempel link pada **Link Google Meet** dan tekan **Simpan link**.', 'Tombol WhatsApp di kartu langsung membuka obrolan dengan murid.'] },
      { id: 'keluar', judul: 'Mengeluarkan murid', l: ['Buka **Detail**, tab **Ringkasan**, paling bawah: **Keluarkan dari murid**.', 'Ini baru pengajuan. Murid keluar setelah admin menyetujui.'] }
    ] },
    { id: 'sesi', ikon: '✅', judul: 'Lapor sesi dan absen', ket: 'Setelah selesai mengajar', isi: [
      { id: 'lapor', judul: 'Lapor sesi', misi: 'lapor', l: ['Di kartu murid tekan **Lapor sesi**.', 'Pilih kehadiran, isi setoran dan nilai, lalu **Simpan jurnal**.'] },
      { id: 'kode', judul: 'Arti Hadir, Izin, Sakit, Alpa, Guru izin', l: ['**Izin / Sakit**: murid memberi kabar. Tulis alasannya.', '**Alpa**: murid tidak hadir tanpa kabar.', '**Guru izin**: Anda yang berhalangan. Pertemuan ini wajib diganti.'] },
      { id: 'pengganti', judul: 'Sesi pengganti', l: ['**Utang pertemuan pengganti** di kartu berarti ada sesi Guru izin yang belum diganti.', 'Saat mengganti, buka **Lapor sesi**, pilih **Hadir**, lalu centang **Sesi pengganti**.'] },
      { id: 'nilai', judul: 'Penilaian dan target', l: ['Beri angka 1 sampai 5 untuk kelancaran, makhraj, tajwid, dan adab. Angka 5 paling baik.', 'Nilai akhir boleh dikosongkan: dihitung otomatis dari empat angka itu.', 'Isi **Target / PR** dan **Catatan perbaikan** bila ada.', 'Kelas Gold atau Platinum yang masih trial: buka **Hasil trial**, lalu pilih hasilnya.'] },
      { id: 'massal', judul: 'Absen semua murid sekaligus', l: ['Tekan **Absen semua murid**, pilih tanggal.', 'Tekan **Semua hadir**, lalu ubah yang tidak hadir.', 'Murid yang kehadirannya kosong tidak dicatat.', 'Tekan **Simpan absen**.'], sorot: '.gk-absen-btn', buka: AKTIF },
      { id: 'ubahsesi', judul: 'Memperbaiki atau menghapus laporan', l: ['Buka **Detail**, tab **Sesi & progres**.', 'Di baris sesi tekan **Ubah** atau **Hapus**.', 'Penghapusan tidak bisa dibatalkan, jadi periksa tanggalnya.'] },
      { id: 'tempel', judul: 'Memasukkan laporan lama sekaligus', l: ['Di tab **Sesi & progres** buka **Tempel banyak sesi sekaligus**.', 'Satu baris satu sesi: tanggal | H, I, S, A, atau G | capaian | nilai.', 'Laporan di tanggal yang sama akan diganti.'] }
    ] },
    { id: 'jadwal', ikon: '🗓️', judul: 'Jadwal', ket: 'Jam belajar dan jam kosong', isi: [
      { id: 'baca', judul: 'Membaca jadwal', l: ['**Kapasitas mengajar** menunjukkan seberapa penuh jadwal Anda.', 'Pilih hari. Angka adalah jumlah sesi.', 'Garis hijau berarti jam kosong. Tulisan **BENTROK** berarti dua sesi bertabrakan, segera ubah salah satunya.', 'Di bawah ada **Perubahan jadwal terakhir**.'], sorot: JADWAL },
      { id: 'waktu', judul: 'Isi jam belajar murid', misi: 'waktu', l: ['Tanyakan hari dan jam ke murid.', 'Di tab **Jadwal** tekan **Isi jam** di sebelah namanya, pilih, lalu **Simpan**.'] },
      { id: 'ubah', judul: 'Ganti jam belajar murid', misi: 'ubah', l: ['Di kartu murid tekan **Ubah waktu**.', 'Pilih hari dan jam baru, lalu **Simpan**.'] },
      { id: 'kosong', judul: 'Isi jam kosong', misi: 'jam', l: ['Di tab **Jadwal** pilih hari, lalu **Atur jam kosong**.', 'Tambah jamnya, salin ke hari lain bila sama, lalu **Simpan**.'] }
    ] },
    { id: 'mukafaah', ikon: '💰', judul: 'Mukafaah', ket: 'Perhitungan, koreksi, dan bukti transfer', isi: [
      { id: 'angka', judul: 'Membaca mukafaah', l: ['Dihitung per murid per periode, dibayar sehari setelah periode berakhir.', 'Periode yang belum selesai masih **estimasi**.', 'Urutan status: **Sedang berjalan**, **Akan datang**, **Menunggu pembayaran**, **Sudah dibayar**.', 'Di bawah ada tabel **Tarif per murid per periode**.'], sorot: MK },
      { id: 'bukti', judul: 'Bukti transfer', l: ['Buka tab **Mukafaah**, cari kartu periodenya.', 'Ketuk gambar bukti transfer untuk memperbesar.'] },
      { id: 'keliru', judul: 'Data kelas atau tarif keliru', l: ['Di kartu murid, pada baris mukafaah, tekan **Ada yang keliru?**', 'Pilih bagian yang salah, tulis yang seharusnya, lalu **Kirim ke Pembina**.'] },
      { id: 'koreksi', judul: 'Ajukan koreksi mukafaah', l: ['Di kartu periode tekan **Ajukan koreksi**.', 'Pilih bagiannya, tulis penjelasan (perkiraan kekurangan boleh kosong), lalu **Kirim ke Finance**.', 'Jawaban muncul di kartu periode itu.'] },
      { id: 'kembali', judul: 'Kembalikan kelebihan dana', l: ['Di kartu periode tekan **Kembalikan kelebihan dana**.', 'Transfer hanya ke rekening yang tampil di layar itu.', 'Isi jumlah dan keterangan, unggah bukti, lalu **Kirim ke Finance**.'] },
      { id: 'rapat', judul: 'Rapat pengajar', l: ['Di bagian bawah tab **Mukafaah** ada **Rapat pengajar**, muncul setelah ada rapat yang disetujui Pembina.', 'Di sana terlihat kehadiran, bonus, dan poin evaluasi.'] }
    ] }
  ];

  function baca(k) { try { return !!localStorage.getItem(k); } catch (e) { return false; } }
  function lihatSaja() { return document.body.classList.contains('gk-baca'); }
  function ada(f) { return !(lihatSaja() && f.id === 'mukafaah'); }
  function selesai(f, x) {
    if (x.notif && window.Notification && Notification.permission === 'granted') return true;
    if (x.misi && !lihatSaja()) return baca('mto_misi:guru:' + x.misi);
    return baca('mto_panduan:' + f.id + '.' + x.id);
  }
  function hitung(f) { return f.isi.filter(function (x) { return selesai(f, x); }).length; }

  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks) e.textContent = teks; return e; }
  function tebal(e, t) { t.split('**').forEach(function (b, i) { e.appendChild(i % 2 ? el('b', '', b) : document.createTextNode(b)); }); return e; }
  function tombol(cls, teks, klik) { var b = el('button', cls, teks); b.type = 'button'; b.addEventListener('click', klik); return b; }
  function baris(ikon, judul, ket, klik) {
    var b = tombol('pg-baris', '', klik), t = el('span', 'pg-teks');
    t.append(el('b', '', judul), el('small', '', ket));
    b.append(el('span', 'pg-ikon', ikon), t, el('i', '', '›'));
    return b;
  }
  function bilah(n, dari) {
    var w = el('div', 'pg-bilah'), s = el('span');
    s.style.width = (dari ? Math.round(n / dari * 100) : 0) + '%'; w.appendChild(s);
    w.setAttribute('role', 'progressbar'); w.setAttribute('aria-valuemin', '0'); w.setAttribute('aria-valuemax', String(dari)); w.setAttribute('aria-valuenow', String(n));
    w.setAttribute('aria-label', n + ' dari ' + dari + ' panduan selesai');
    return w;
  }

  var dlg = null, isi = null, alat = null; /* alat = fungsi dari js/tur.js */
  function tutup() { if (!dlg) return; var d = dlg; dlg = null; if (d.open) d.close(); d.remove(); }
  function gambar(anak) {
    if (!dlg) {
      dlg = el('dialog', 'tur-misi pg'); isi = el('div', 'tur-misi-isi'); dlg.appendChild(isi);
      dlg.setAttribute('aria-label', 'Panduan guru');
      var d = dlg; d.addEventListener('close', function () { if (dlg === d) tutup(); else d.remove(); });
      document.body.appendChild(dlg); dlg.showModal();
    }
    isi.textContent = '';
    anak.forEach(function (a) { if (a) isi.appendChild(a); });
    dlg.scrollTop = 0; isi.scrollTop = 0;
    var h = isi.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus(); }
  }

  function utama() {
    var daftar = FOLDER.filter(ada), n = 0, semua = 0, lanjut = null;
    daftar.forEach(function (f) {
      n += hitung(f); semua += f.isi.length;
      if (!lanjut) f.isi.some(function (x) { if (!selesai(f, x)) { lanjut = [f, x]; return true; } return false; });
    });
    var kotak = el('div', 'pg-grup');
    daftar.forEach(function (f) {
      var s = hitung(f), b = baris(f.ikon, f.judul, f.ket + ' · ' + s + '/' + f.isi.length, function () { folder(f); });
      if (s === f.isi.length) b.classList.add('beres');
      kotak.appendChild(b);
    });
    var lain = el('div', 'pg-grup');
    lain.appendChild(baris('🧪', 'Latihan bebas', 'Coba dengan murid sendiri, tidak disimpan', function () { tutup(); alat.bebas(); }));
    lain.appendChild(baris('🔁', 'Putar ulang tur halaman', 'Pengenalan singkat di layar', function () { tutup(); alat.tur(); }));
    gambar([
      el('h2', '', 'Panduan guru'),
      el('p', 'tur-misi-ket', n + ' dari ' + semua + ' panduan selesai.'), bilah(n, semua),
      lanjut ? tombol('tur-lanjut', 'Lanjutkan: ' + lanjut[1].judul, function () { item(lanjut[0], lanjut[1]); }) : null,
      kotak, lain, tombol('tur-lewati', 'Tutup', tutup)
    ]);
  }
  function folder(f) {
    var kotak = el('div', 'pg-grup');
    f.isi.forEach(function (x) {
      var ok = selesai(f, x), latih = x.misi && !lihatSaja();
      var b = baris(ok ? '✓' : '○', x.judul, ok ? (latih ? 'Sudah dilatih' : 'Sudah') : (latih ? 'Belum dilatih' : 'Belum dibaca'), function () { item(f, x); });
      if (ok) b.classList.add('beres');
      kotak.appendChild(b);
    });
    gambar([tombol('pg-balik', '‹ Semua folder', utama), el('h2', '', f.judul), el('p', 'tur-misi-ket', hitung(f) + ' dari ' + f.isi.length + ' selesai.'), bilah(hitung(f), f.isi.length), kotak, tombol('tur-lewati', 'Tutup', tutup)]);
  }
  function item(f, x) {
    var i = f.isi.indexOf(x), lanjut = f.isi[i + 1], latih = x.misi && !lihatSaja() && window.MTO_CONTOH;
    var ol = el('ol', 'pg-langkah');
    x.l.forEach(function (t) { ol.appendChild(tebal(el('li'), t)); });
    function berikut() { if (lanjut) item(f, lanjut); else folder(f); }
    function paham() { try { localStorage.setItem('mto_panduan:' + f.id + '.' + x.id, '1'); } catch (e) { /* abaikan */ } berikut(); }
    var aksi = [];
    if (latih) aksi.push(tombol('tur-lanjut', (selesai(f, x) ? 'Latihan lagi' : 'Mulai latihan') + ' · murid contoh', function () { tutup(); window.MTO_CONTOH.mulai(x.misi); }));
    if (x.notif && window.MTO_NOTIF) aksi.push(tombol('tur-lanjut', 'Buka langkahnya', function () { try { localStorage.setItem('mto_panduan:' + f.id + '.' + x.id, '1'); } catch (e) { /* abaikan */ } tutup(); window.MTO_NOTIF.buka(); }));
    if (x.sorot) aksi.push(tombol('tur-balik', 'Tunjukkan letaknya', function () {
      tutup();
      alat.sorot({ sel: x.sorot, buka: x.buka, judul: x.judul, teks: x.l[0].replace(/\*\*/g, '') }, function (ketemu) {
        item(f, x);
        if (!ketemu) isi.insertBefore(el('p', 'pg-catat', 'Bagian ini belum muncul di akun Anda, misalnya karena belum ada murid.'), isi.querySelector('ol'));
      });
    }));
    /* Panduan yang punya latihan baru terhitung selesai setelah dilatih. */
    aksi.push(tombol(aksi.length ? 'tur-balik' : 'tur-lanjut', latih ? (lanjut ? 'Lewati ke berikutnya' : 'Kembali ke folder') : 'Sudah paham', latih ? berikut : paham));
    gambar([tombol('pg-balik', '‹ ' + f.judul, function () { folder(f); }), el('h2', '', x.judul), ol,
      latih && !selesai(f, x) ? el('p', 'pg-catat', 'Terhitung selesai setelah Anda berhasil di tahap "coba sendiri".') : null].concat(aksi, [tombol('tur-lewati', 'Tutup', tutup)]));
  }

  window.MTO_PANDUAN = { buka: function (a) { alat = a; if (document.querySelector('dialog[open]')) return; utama(); }, daftar: FOLDER };
})();
