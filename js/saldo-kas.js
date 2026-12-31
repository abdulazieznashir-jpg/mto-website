/* Beranda Owner: saldo kas per rekening, "Gaji Owner", dan panduan fitur baru.
 * Setiap fitur baru untuk Pembina wajib ditambahkan ke daftar BARU di bawah (lihat CLAUDE.md). */
(function () {
  'use strict';
  /* id unik; "sasaran" = unsur yang disorot tombol "Tunjukkan"; "halaman" = tautan bila fitur ada di halaman lain. */
  var BARU = [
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
    { id: 'saldo-kas', tanggal: '29 Des 2026', judul: 'Saldo kas per rekening', letak: 'Beranda → kartu Kas', sasaran: '#obSaldo', langkah: [
      'Buka aplikasi bank atau e-wallet, lihat saldonya.',
      'Di kartu Kas, tekan "Isi saldo" pada rekening itu, ketik angkanya, lalu Simpan. Untuk mengubah, tekan "Ubah".',
      'Rekening yang tidak dipakai: buka "Ubah" lalu "Sembunyikan". Rekening baru: "Tambah rekening".',
      'Setelah semua saldo terisi, "Uang bebas" muncul otomatis.',
      'Perbarui saldo setiap tanggal 10, sebelum dan sesudah gajian.'] },
    { id: 'diambil-pembina', tanggal: '29 Des 2026', judul: 'Catat gaji owner', letak: 'Beranda → kartu Kas → Gaji Owner', sasaran: '#obAmbil', langkah: [
      'Setiap mengambil gaji atau memakai uang Mahkota untuk keperluan pribadi, tekan "Catat gaji owner".',
      'Isi tanggal, jumlah, rekening, dan keperluan, lalu Simpan.',
      'Salah isi: tekan "Hapus" pada baris itu, lalu catat ulang.'] },
    { id: 'aturan-dm', tanggal: '29 Des 2026', judul: 'Ketentuan dan bonus Deal Maker', letak: 'Halaman Tim (HRD) → Surat Kesepakatan', halaman: 'hrd.html', langkah: [
      'Buka halaman Tim, pilih orangnya, bagian Surat Kesepakatan.',
      'Setelah orang itu tanda tangan, periksa lalu tekan setujui.',
      'Mengubah isi: tawarkan dokumen baru dari templat "Ketentuan & bonus Deal Maker" (magang, trial, atau tetap). Versi lama tersimpan sebagai arsip.'] }
  ];
  var sb, D = null, buka = null, KUNCI = 'mto_baru_dilihat';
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
    pesan.textContent = 'Menyimpan…';
    sb.rpc(nama, arg).then(function (x) { if (x.error) { pesan.textContent = 'Belum tersimpan: ' + x.error.message; return; } buka = null; muat(); },
      function () { pesan.textContent = 'Belum tersimpan. Periksa koneksi.'; });
  }
  function isian(label, tipe, nilai) {
    var l = el('label', null, label), i = el(tipe === 'select' ? 'select' : 'input'); if (tipe !== 'select') { i.type = tipe === 'angka' ? 'text' : tipe; if (tipe === 'angka') i.inputMode = 'numeric'; if (nilai != null) i.value = nilai; }
    l.appendChild(i); return { l: l, i: i };
  }
  function formulir(bidang, simpan, lain) {
    var f = el('form', 'sk-form'), p = el('p', 'sk-pesan'); p.setAttribute('role', 'status'); bidang.forEach(function (b) { f.appendChild(b.l); });
    var a = el('div', 'sk-aksi'), s = el('button', 'ob-tombol', 'Simpan'); s.type = 'submit'; a.appendChild(s); a.appendChild(tombol('Batal', function () { buka = null; gambar(); })); if (lain) a.appendChild(lain(p));
    f.appendChild(a); f.appendChild(p); f.onsubmit = function (e) { e.preventDefault(); simpan(p); }; return f;
  }
  function gambar() {
    var k = document.getElementById('obSaldo'); if (!k || !D) return; k.textContent = '';
    var total = 0, kosong = 0, rek = D.rekening || [];
    k.appendChild(el('h3', 'ob-sub', 'Saldo per rekening'));
    rek.forEach(function (r) {
      var ada = r.saldo != null; if (ada) total += Number(r.saldo); else kosong++;
      var id = 'r' + r.id;
      k.appendChild(baris(r.nama, ada ? 'per ' + tgl(r.tanggal) : 'belum diisi', ada ? rp(r.saldo) : '—', tombol(ada ? 'Ubah' : 'Isi saldo', function () { buka = id; gambar(); })));
      if (buka === id) {
        var n = isian('Saldo ' + r.nama + ' hari ini (Rp)', 'angka', ada ? r.saldo : null);
        k.appendChild(formulir([n], function (p) { var v = angka(n.i.value); if (v == null) { p.textContent = 'Isi angkanya dulu.'; return; } kirim('kas_saldo_simpan', { p_rekening: r.id, p_saldo: v }, p); },
          function (p) { return tombol('Sembunyikan rekening', function () { kirim('kas_rekening_atur', { p_nama: r.nama, p_aktif: false }, p); }); }));
        n.i.focus();
      }
    });
    k.appendChild(baris('Total saldo', kosong ? kosong + ' rekening belum diisi' : '', kosong === rek.length ? '—' : rp(total)));
    if (buka === 'baru') {
      var nm = isian('Nama rekening atau e-wallet', 'text');
      k.appendChild(formulir([nm], function (p) { kirim('kas_rekening_atur', { p_nama: nm.i.value, p_aktif: true }, p); })); nm.i.focus();
    } else k.appendChild(tombol('Tambah rekening', function () { buka = 'baru'; gambar(); }));

    var w = D.kewajiban || {}, tahan = (+w.honor || 0) + (+w.tim || 0) + (+w.titipan || 0);
    k.appendChild(el('h3', 'ob-sub', 'Uang bebas (perkiraan)'));
    if (kosong || !rek.length) k.appendChild(el('p', 'sk-ket', 'Muncul setelah semua saldo terisi. Yang harus disisihkan saat ini: ' + rp(tahan) + '.'));
    else {
      k.appendChild(baris('Honor pengajar belum dibayar', '', rp(w.honor))); k.appendChild(baris('Gaji dan bonus tim siklus ini', '', rp(w.tim)));
      k.appendChild(baris('Uang peserta untuk masa belajar yang belum berjalan', '', rp(w.titipan)));
      var h = baris('Uang bebas', 'Total saldo dikurangi tiga pos di atas', rp(total - tahan)); h.classList.add('sk-hasil'); if (total < tahan) h.classList.add('sk-kurang'); k.appendChild(h);
    }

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
  function muat() {
    var k = document.getElementById('obSaldo'); if (!k || !sb) return;
    sb.rpc('kas_ringkas').then(function (x) {
      if (x.error || !x.data || !x.data.rekening) { if (!D) k.textContent = 'Saldo kas belum dapat dimuat.'; return; }
      D = x.data; if (!buka) gambar(); /* jangan hapus isian yang sedang diketik */
    }, function () { if (!D) k.textContent = 'Saldo kas belum dapat dimuat.'; });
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
})();
