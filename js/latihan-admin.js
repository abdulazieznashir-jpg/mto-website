/* Latihan praktik untuk Admin After Sales dan Admin Deal Maker (admin.html): dipandu tombol demi tombol, lalu coba sendiri.
 * Data contoh disuapkan ke js/mode-trial.js lewat MTO_CONTOH.data(); selama latihan tidak ada yang terkirim ke database.
 * WAJIB dimuat setelah mode-trial.js dan sebelum pustaka Supabase. Berkas ini bisa dibaca publik: jangan tulis data asli. */
(function () {
  'use strict';
  if (window.MTO_CONTOH) return;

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
    return { id: id, peran: 'aftersales', judul: judul, hash: '#dashboard', cerita: cerita, bantu: bantu,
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
    return { id: id, peran: 'aftersales', judul: judul, hash: '#masalah', cerita: cerita,
      bantu: 'Buka "Catat masalah sendiri" di atas halaman, pilih jenisnya, isi ' + (entitas === 'peserta' ? 'ID' : 'email') + ' dan judul singkat, lalu Simpan masalah.',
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
    return { id: id, peran: 'dealmaker', judul: judul, hash: '#dealmaker', cerita: cerita, langkah: langkahTambah(mau),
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
    return { id: id, peran: 'dealmaker', judul: judul, hash: '#dealmaker', cerita: cerita, bantu: bantu, data: dataLead(o),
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
    return { id: id, peran: 'dealmaker', judul: judul, hash: '#followup', cerita: cerita,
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

  /* ================= LANGKAH TERPANDU: satu tombol disorot, ditekan, lalu lanjut ================= */
  function terlihat(e) { return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }
  function ada(e, isi) { return !isi || e.textContent.toLowerCase().indexOf(isi.toLowerCase()) >= 0; }
  /* Elemen pertama yang terlihat; dialog paling atas diutamakan. isi = potongan teks yang harus ada. */
  function cari(sel, isi) {
    var d = document.querySelectorAll('dialog[open]:not(.ak):not(.tur)'), akar = d.length ? [d[d.length - 1], document] : [document];
    for (var i = 0; i < akar.length; i++) {
      var a = akar[i].querySelectorAll(sel);
      for (var j = 0; j < a.length; j++) if (terlihat(a[j]) && !a[j].closest('#akPandu') && ada(a[j], isi)) return a[j];
    }
    return null;
  }
  function di(wadah, teks, sel, isi) { return function () { var w = cari(wadah, teks); if (!w) return null; var a = w.querySelectorAll(sel); for (var i = 0; i < a.length; i++) if (terlihat(a[i]) && ada(a[i], isi)) return a[i]; return null; }; }
  function Tk(t, sel, isi) { return { t: t, s: typeof sel === 'function' ? sel : function () { return cari(sel, isi); } }; }
  function I(t, sel, mau, ketik) { return { t: t, s: function () { return cari(sel); }, mau: String(mau), ketik: !!ketik }; }
  function C(t, sel) { return { t: t, s: function () { return cari(sel); }, centang: true }; }

  var NAMA_PILIH = { saya_sendiri: 'Saya sendiri', ortu_untuk_anak: 'Orang tua atau wali, untuk anak', pasangan: 'Suami atau istri, untuk pasangan', P: 'Perempuan', L: 'Laki-laki', silver: 'Silver', gold: 'Gold', platinum: 'Platinum', weekday: 'Senin sampai Jumat', weekend: 'Sabtu sampai Ahad', '1': '1 bulan', '3': '3 bulan', ibu: 'Ibu', suami: 'Suami' };
  /* Urutan kolom mengikuti formulir "Tambahkan data peserta". */
  var KOLOM = [['kasus', 'dmt-kasus', 'Pendaftar'], ['pendaftar_nama', 'dmt-pendaftar-nama', 'Nama pendaftar', 1], ['pendaftar_hub', 'dmt-pendaftar-hub', 'Hubungan'], ['pendaftar_wa', 'dmt-pendaftar-wa', 'WhatsApp pendaftar', 1],
    ['nama', 'dmt-nama', 'Nama peserta', 1], ['jk', 'dmt-jk', 'Jenis kelamin'], ['wa', 'dmt-wa', 'WhatsApp peserta', 1], ['email', 'dmt-email', 'Email peserta', 1],
    ['program', 'dmt-program', 'Program'], ['kelas', 'dmt-kelas', 'Paket'], ['durasi', 'dmt-durasi', 'Durasi'], ['hari', 'dmt-hari', 'Hari belajar'], ['jam', 'dmt-jam', 'Jam mulai', 1]];
  function langkahTambah(mau) {
    var a = [Tk('Tekan **Tambahkan data peserta**.', '#dmTambahBuka')];
    KOLOM.forEach(function (k) {
      var v = mau[k[0]]; if (!v) return;
      var nama = NAMA_PILIH[v] || v;
      a.push(I(k[3] ? 'Tekan kotak **' + k[2] + '**, lalu ketik **' + v + '**.' : 'Di kotak **' + k[2] + '**, pilih **' + nama + '**.', '#' + k[1], v, k[3]));
    });
    if (mau.izin) a.push(C('Peserta sudah setuju. Centang kotak **persetujuan**.', '#dmt-setuju'));
    a.push(Tk('Tekan **Simpan**.', '#dmTambahSimpan'));
    a.push(Tk('Muncul **Konfirmasi Closing**. Ia belum bayar, jadi tekan **Batal**.', '.dmv-form-footer .dmv-secondary'));
    return a;
  }

  /* --- Peserta contoh After Sales yang lengkap --- */
  function detailAS(id, nama, lain) {
    var d = { id: id, nama: nama, email: 'contoh' + (-id) + '@contoh.invalid', wa: '6281200000900', jenis_kelamin: 'P', kelas: 'gold', program: 'Tahsin · Reguler', durasi: 1, peserta: 1, hari_diminta: 'weekday', jam_diminta: '19:00:00', total: HARGA.gold, bank_pembayaran: 'BSI', tipe_pendaftar: 'baru', gelombang: 'gelombang_1', periode_label: 'P80', periode_berakhir: tgl(10), tanggal_halaqah: tgl(-20), status: 'diterima', dibuat_at: lalu(30), diterima_at: lalu(29), lunas_at: lalu(29) };
    Object.keys(lain || {}).forEach(function (k) { d[k] = lain[k]; });
    return d;
  }
  function tgl(n) { return new Date(Date.now() + n * 86400000).toISOString().slice(0, 10); }
  function diLog(rec, f) { return hanya(rec, f).length > 0; }
  function satu(f, pesan) { return function (rec) { return diLog(rec, f) ? null : pesan; }; }

  var ANI = antre(-41, 'Ani (contoh)', 'gold', 'P', 1);
  function hilang(f) { return hanya(catatan, f).length > 0; }
  var LAYAR_AS = [
    { id: 's1', peran: 'aftersales', judul: 'Batalkan sertifikat yang salah', hash: '#murid', cerita: 'Ustadz Fulan salah memilih juz. Citra (contoh) lulus Juz 29, tetapi sertifikatnya terbit Juz 30. Batalkan sertifikat Citra supaya guru bisa membuat ulang.',
      data: { sertifikat_daftar: function () { var b = hilang('sertifikat_batal'); return [
        { id: -91, nomor: 'MTO/TFZ/30/CONTOH/002', nama: 'Citra (contoh)', juz: 30, predikat: 'Mumtaz', guru: 'Ustadz Fulan', tanggal: tgl(0), status: b ? 'batal' : 'terbit', batal_alasan: b ? 'Salah juz' : null },
        { id: -92, nomor: 'MTO/TFZ/30/CONTOH/001', nama: 'Dewi (contoh)', juz: 30, predikat: 'Jayyid', guru: 'Ustadzah Fulanah', tanggal: tgl(-1), status: 'terbit' }]; } },
      langkah: [Tk('Tekan **Sertifikat murid**.', '#srtBuka'), Tk('Di baris Citra, tekan **Batalkan**.', di('.srt-baris', 'Citra', '.srt-batal')), I('Ketik alasannya: **Salah juz**.', '.srt [name="alasan"]', 'Salah juz', true), Tk('Tekan **Ya, batalkan**.', '.srt-ya')],
      periksa: function (rec) { var k = hanya(rec, 'sertifikat_batal'); if (!k.length) return 'Belum ada yang dibatalkan.'; return k.every(function (x) { return Number(x.a.p_id) === -91; }) ? null : 'Yang harus dibatalkan hanya milik Citra.'; } },
    { id: 'e1', peran: 'aftersales', judul: 'Perbaiki data peserta', hash: '#dashboard', cerita: 'Ani (contoh) baru bilang ia hanya bisa belajar akhir pekan, padahal tercatat Senin sampai Jumat. Perbaiki datanya.',
      data: { admin_daftar_menunggu_masuk_grup: [ANI], admin_detail_after_sales: detailAS(-41, 'Ani (contoh)'), admin_update_after_sales: {} },
      langkah: [Tk('Di kartu Ani, tekan **Edit**.', di('.bd-peserta', 'Ani', '.bd-edit-data', 'Edit')), I('Di **Hari belajar**, pilih **Weekend**.', '.bd-detail-dialog [name="hari_diminta"]', 'weekend'), Tk('Tekan **Simpan perubahan**.', '.bd-detail-dialog .bd-edit-save')],
      periksa: function (rec) { var k = hanya(rec, 'admin_update_after_sales').pop(); if (!k) return 'Belum disimpan.'; return /weekend/.test(JSON.stringify(k.a)) ? null : 'Hari belajar belum diubah ke akhir pekan.'; } },
    { id: 'r1', peran: 'aftersales', judul: 'Kembalikan ke Deal Maker', hash: '#dashboard', cerita: 'Ternyata bukti bayar Ani (contoh) milik orang lain. Ia belum masuk grup. Kembalikan datanya ke Deal Maker.',
      data: { admin_daftar_menunggu_masuk_grup: function () { return hilang('admin_kembalikan_ke_dm') ? [] : [ANI]; }, admin_kembalikan_ke_dm: {} },
      langkah: [Tk('Di kartu Ani, tekan **Rollback**.', di('.bd-peserta', 'Ani', '.bd-edit-data', 'Rollback')), Tk('Tombolnya berubah jadi **Yakin?** Tekan sekali lagi.', function () { return di('.bd-peserta', 'Ani', '.bd-edit-data', 'Yakin')() || di('.bd-peserta', 'Ani', '.bd-edit-data', 'Rollback')(); })],
      periksa: satu('admin_kembalikan_ke_dm', 'Belum dikembalikan.') },
    { id: 'h1', peran: 'aftersales', judul: 'Hapus lalu pulihkan', hash: '#dashboard', cerita: 'Anda diminta membuang data Ani (contoh), lalu ternyata keliru. Hapus, kemudian pulihkan lagi.',
      data: { admin_daftar_menunggu_masuk_grup: function () { return hilang('admin_hapus_after_sales') && !hilang('admin_pulihkan_after_sales') ? [] : [ANI]; }, admin_hapus_after_sales: {}, admin_pulihkan_after_sales: {},
        admin_daftar_sampah_after_sales: function () { return hilang('admin_hapus_after_sales') && !hilang('admin_pulihkan_after_sales') ? [ANI] : []; } },
      langkah: [Tk('Di kartu Ani, tekan **Hapus**. Lalu tekan **OK** pada pertanyaan yang muncul.', di('.bd-peserta', 'Ani', '.bd-hapus-data')), Tk('Sekarang pulihkan. Tekan **Buka Tempat Sampah**.', '#bdSampahToggle'), Tk('Di samping Ani, tekan **Pulihkan**.', '.bd-restore')],
      periksa: function (rec) { return !diLog(rec, 'admin_hapus_after_sales') ? 'Belum dihapus.' : diLog(rec, 'admin_pulihkan_after_sales') ? null : 'Sudah dihapus, tetapi belum dipulihkan.'; } },
    { id: 'p1', peran: 'aftersales', judul: 'Tempatkan peserta ke pengajar', hash: '#murid', cerita: 'Citra (contoh), Gold, meminta Senin sampai Jumat jam 19.00 dan belum punya pengajar. Tempatkan ke Ustadzah Fulanah.',
      data: { admin_daftar_peserta_grup: function () { return hilang('admin_tempatkan_jadwal') ? [] : [{ id: -61, nama: 'Citra (contoh)', kelas: 'gold', jenis_kelamin: 'P', durasi: 1, hari_diminta: 'weekday', jam_diminta: '19:00' }]; },
        ustadz_cocok: [{ email: 'u1@contoh.invalid', nama: 'Ustadzah Fulanah (contoh)' }], ustadz_terdekat: [],
        admin_daftar_pengajar: [{ email: 'u1@contoh.invalid', nama: 'Ustadzah Fulanah (contoh)', jenis_kelamin: 'P', aktif: true }], admin_kapasitas_halaqoh: [], admin_tempatkan_jadwal: {} },
      langkah: [Tk('Tekan kartu **Citra**.', '.pk-kartu', 'Citra'), Tk('Tekan **Pilih Pengajar Manual**.', '#pkPanelIsi .pk-tombol-utama', 'Pilih Pengajar'), Tk('Tandai **Ustadzah Fulanah**.', '#pkPanelIsi input[name="pkPengajar"]'), Tk('Tekan **Pilih**.', '.pk-tombol-baris'), Tk('Berhasil ditempatkan. Tekan **Kembali ke Peserta**.', '#pkPanelIsi .pk-tombol-kedua', 'Kembali ke Peserta')],
      periksa: satu('admin_tempatkan_jadwal', 'Belum ditempatkan.') },
    { id: 'u1', peran: 'aftersales', judul: 'Daftar ulang 3 bulan', hash: '#dashboard', cerita: 'Ani (contoh), Gold, mau lanjut 3 bulan. Ia sudah transfer Rp921.000 dan uangnya sudah masuk. Buat daftar ulangnya.',
      data: { admin_daftar_menunggu_masuk_grup: [ANI], admin_detail_after_sales: detailAS(-41, 'Ani (contoh)'), admin_daftar_ulang_terbuka: false,
        admin_jadwal_gelombang: function () { var a = []; for (var n = 81; n <= 86; n++) a.push({ periode: 'P' + n, kode: 'gelombang_1', mulai: tgl(15 + (n - 81) * 30), berakhir: tgl(44 + (n - 81) * 30) }); return a; },
        admin_buat_daftar_ulang: { id: -71, token: 'contoh', total: 921000, potongan_rp: 0, periode_label: 'P81-3BLN-P83', gelombang: 'gelombang_1' }, admin_verifikasi_daftar_ulang: {} },
      langkah: [Tk('Di kartu Ani, tekan **Detail**.', di('.bd-peserta', 'Ani', '.bd-lihat-detail')), Tk('Tekan **Daftar ulang**.', '.bd-detail-dialog .bd-edit-save', 'Daftar ulang'), Tk('Ia mau 3 bulan. Tekan **3 bulan**.', '.du-opsi', '3 bulan'), Tk('Baca ringkasannya: Gold, 3 bulan, Rp921.000. Sesuai, tekan **Buat tagihan**.', '.du-buat'), Tk('Invoice jadi: Rp921.000. Uangnya sudah masuk, tekan **Sudah bayar, verifikasi**.', '.du-tombol-utama', 'Sudah bayar'), Tk('Tekan sekali lagi: **Yakin transfer sudah masuk?**', function () { return cari('.du-tombol-utama', 'Yakin') || cari('.du-tombol-utama', 'Sudah bayar'); }), Tk('Selesai. Tekan **Selesai**.', '.du-tombol-utama', 'Selesai')],
      periksa: function (rec) { var k = hanya(rec, 'admin_buat_daftar_ulang').pop(); if (!k) return 'Invoice belum dibuat.'; if (Number((k.a.p_data || {}).durasi) !== 3) return 'Durasinya seharusnya 3 bulan.'; return diLog(rec, 'admin_verifikasi_daftar_ulang') ? null : 'Belum ditekan "Sudah bayar, verifikasi".'; } },
    { id: 'u2', peran: 'aftersales', judul: 'Daftar ulang: naik paket', hash: '#dashboard', cerita: 'Ani (contoh) sekarang Gold. Ia mau naik ke Platinum untuk 1 bulan, sudah transfer Rp499.000 dan uangnya sudah masuk. Buat daftar ulangnya.',
      data: { admin_daftar_menunggu_masuk_grup: [ANI], admin_detail_after_sales: detailAS(-41, 'Ani (contoh)'), admin_daftar_ulang_terbuka: false,
        admin_jadwal_gelombang: function () { var a = []; for (var n = 81; n <= 86; n++) a.push({ periode: 'P' + n, kode: 'gelombang_1', mulai: tgl(15 + (n - 81) * 30), berakhir: tgl(44 + (n - 81) * 30) }); return a; },
        admin_buat_daftar_ulang: { id: -71, token: 'contoh', total: 499000, potongan_rp: 0, periode_label: 'P81', kelas: 'platinum', gelombang: 'gelombang_1' }, admin_verifikasi_daftar_ulang: {} },
      langkah: [Tk('Di kartu Ani, tekan **Detail**.', di('.bd-peserta', 'Ani', '.bd-lihat-detail')), Tk('Tekan **Daftar ulang**.', '.bd-detail-dialog .bd-edit-save', 'Daftar ulang'), Tk('Ia mau naik paket. Tekan **Platinum**.', '.du-segmen button', 'Platinum'), Tk('Ia mau 1 bulan. Tekan **1 bulan**.', '.du-opsi', '1 bulan'), Tk('Baca ringkasannya: Platinum, 1 bulan, Rp499.000. Sesuai, tekan **Buat tagihan**.', '.du-buat'), Tk('Invoice jadi: Rp499.000. Uangnya sudah masuk, tekan **Sudah bayar, verifikasi**.', '.du-tombol-utama', 'Sudah bayar'), Tk('Tekan sekali lagi: **Yakin transfer sudah masuk?**', function () { return cari('.du-tombol-utama', 'Yakin') || cari('.du-tombol-utama', 'Sudah bayar'); }), Tk('Selesai. Tekan **Selesai**.', '.du-tombol-utama', 'Selesai')],
      periksa: function (rec) { var k = hanya(rec, 'admin_buat_daftar_ulang').pop(); if (!k) return 'Invoice belum dibuat.'; if ((k.a.p_data || {}).kelas !== 'platinum') return 'Paketnya seharusnya Platinum.'; if (Number((k.a.p_data || {}).durasi) !== 1) return 'Durasinya seharusnya 1 bulan.'; return diLog(rec, 'admin_verifikasi_daftar_ulang') ? null : 'Belum ditekan "Sudah bayar, verifikasi".'; } },
    { id: 'u3', peran: 'aftersales', judul: 'Peserta cuti: pindah periode', hash: '#dashboard', cerita: 'Ani (contoh) sudah bayar P81, tetapi mau melahirkan sebelum sempat mulai. Jatahnya dipakai di P82. Pindahkan periodenya.',
      data: { admin_daftar_menunggu_masuk_grup: [ANI], admin_detail_after_sales: detailAS(-41, 'Ani (contoh)'),
        admin_cuti_pindah_periode: function () { return { nama: 'Ani (contoh)', dari: 'P81', ke: 'P82', label_lama: 'P81', label_baru: 'P82', mulai: tgl(45), guru: 'Ustadzah Fulanah (contoh)' }; } },
      langkah: [Tk('Di kartu Ani, tekan **Detail**.', di('.bd-peserta', 'Ani', '.bd-lihat-detail')), Tk('Tekan **Cuti**.', '.bd-detail-dialog .bd-cuti', 'Cuti'), I('Baca ringkasannya: P81 menjadi P82. Di **Alasan cuti**, ketik **melahirkan**.', '.cuti-alasan', 'melahirkan', true), Tk('Tekan **Pindahkan ke P82**.', '.cuti-dialog .du-buat', 'Pindahkan'), Tk('Sudah dipindah. Kabari pengajar dan pesertanya, lalu tekan **Selesai**.', '.cuti-dialog .du-buat', 'Selesai')],
      periksa: function (rec) { var k = hanya(rec, 'admin_cuti_pindah_periode').filter(function (z) { return z.a.p_terapkan; }).pop(); return !k ? 'Belum dipindah. Tekan "Pindahkan".' : /lahir/i.test(k.a.p_alasan || '') ? null : 'Alasannya seharusnya melahirkan.'; } },
    { id: 'k1', peran: 'aftersales', judul: 'Murid sering tidak hadir', hash: '#dashboard', cerita: 'Ani (contoh) sudah 4 kali berturut-turut tidak hadir. Anda sudah menelepon ibunya: Ani sakit dan masuk lagi hari Senin. Catat hasilnya.',
      data: { admin_murid_absen: function () { return hilang('admin_murid_dihubungi') ? [] : [{ kelas_id: -81, pendaftaran_id: -41, nama: 'Ani (contoh)', wa: '6281200000900', kelas: 'gold', guru: 'Ustadzah Fulanah (contoh)', beruntun: 4, sejak: tgl(-6), sampai: tgl(-1) }]; }, admin_murid_dihubungi: {} },
      langkah: [Tk('Di kartu **Perlu Dihubungi**, lihat Ani. Ibunya sudah ditelepon, jadi tekan **Sudah dihubungi**.', di('.ab-baris', 'Ani', '.ab-aksi button')), I('Di **Apa hasilnya?**, ketik **sakit, masuk lagi Senin**.', '[name="hasil_absen"]', 'sakit, masuk lagi Senin', true), Tk('Tekan **Simpan**.', '.ab-form .bd-edit-save', 'Simpan')],
      periksa: function (rec) { var k = hanya(rec, 'admin_murid_dihubungi').pop(); return !k ? 'Belum dicatat. Tekan "Sudah dihubungi", lalu Simpan.' : /sakit/i.test(k.a.p_hasil || '') ? null : 'Hasilnya seharusnya menyebut sakit.'; } },
    { id: 'k2', peran: 'aftersales', judul: 'Buat laporan belajar', hash: '#dashboard', cerita: 'Ibu Ani (contoh) bertanya, "Anak saya sudah sampai mana?" Siapkan laporan belajarnya dan salin.',
      data: { admin_daftar_menunggu_masuk_grup: [ANI], admin_detail_after_sales: detailAS(-41, 'Ani (contoh)'),
        admin_laporan_belajar: function () { return { nama: 'Ani (contoh)', wa: '6281200000900', periode: 'P80', guru: 'Ustadzah Fulanah (contoh)', dari: tgl(-20), sampai: tgl(-1), hadir: 12, izin: 2, sakit: 1, alpa: 0, guru_izin: 0, nilai: 88, nilai_n: 12, capaian: [{ tanggal: tgl(-2), isi: 'Ziyadah: An-Naba 1–10' }, { tanggal: tgl(-1), isi: 'Ziyadah: An-Naba 11–20' }], perbaikan: 'Panjang pendek bacaan', pr: 'Ulangi An-Naba 1–20' }; } },
      langkah: [Tk('Di kartu Ani, tekan **Detail**.', di('.bd-peserta', 'Ani', '.bd-lihat-detail')), Tk('Tekan **Laporan belajar**.', '.bd-detail-dialog .bd-laporan', 'Laporan'), Tk('Laporannya tersusun dari catatan pengajar. Baca dulu, lalu tekan **Salin laporan**.', '.lapor-salin')],
      periksa: satu('admin_laporan_belajar', 'Laporannya belum dibuka.') }
  ];

  var LAYAR_DM = [
    { id: 'c1', peran: 'dealmaker', judul: 'Closing: kirim ke After Sales', hash: '#followup', cerita: 'Rahma (contoh) sudah transfer ' + rp(HARGA.gold) + ' ke BSI dan uangnya sudah masuk. Tandai closing.',
      data: dataLead({ status: 'belum_closing', kota: 'Bandung', tanggal_lahir: '2000-01-01' }),
      langkah: [Tk('Di kartu Rahma, tekan **Tandai Closing**.', '.dmv-closing', 'Tandai Closing'), I('Di **Rekening tujuan transfer**, pilih **BSI**.', '.dmv-dialog [name="bank"]', 'BSI'), Tk('Closing wajib ada buktinya. Tekan **Pakai bukti contoh**. (Kerja asli: tekan **Unggah bukti transfer**, pilih tangkapan layar dari peserta.)', '.dmv-bukti-contoh'), Tk('Data lain sudah terisi. Periksa, lalu tekan **Simpan Closing & After Sales**.', '.dmv-form-footer .dmv-primary')],
      periksa: function (rec) { var k = hanya(rec, 'dm_tandai_closing_v5').pop(); if (!k) return 'Belum closing.'; if (!k.a.p_bukti_path) return 'Bukti transfer belum diunggah.'; return /BSI/.test(JSON.stringify(k.a)) ? null : 'Rekening tujuan seharusnya BSI.'; } },
    { id: 'x1', peran: 'dealmaker', judul: 'Buang lead dobel', hash: '#followup', cerita: 'Rahma (contoh) tercatat dua kali. Yang ini dobel. Buang ke Tempat Sampah.',
      data: (function () { var d = dataLead({ status: 'belum_closing' }), asli = d.dm_daftar_lead; d.dm_daftar_lead = function (args) { return hilang('dm_pindahkan_ke_sampah') ? { jumlah: 0, hitung: {}, daftar: [] } : asli(args); }; d.dm_pindahkan_ke_sampah = { berhasil: true }; return d; })(),
      langkah: [Tk('Di kartu Rahma, tekan **Hapus**, lalu **OK**.', '#fuDaftar .dmv-hapus')],
      periksa: satu('dm_pindahkan_ke_sampah', 'Belum dipindahkan ke Tempat Sampah.') }
  ];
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


  /* Langkah terpandu untuk soal-soal dasar */
  function cari1(id) { return LAYAR.filter(function (x) { return x.id === id; })[0]; }
  cari1('g1').langkah = [Tk('Periksa dulu. Di kartu Salma, tekan **Detail**.', di('.bd-peserta', 'Salma', '.bd-lihat-detail')), Tk('Datanya sesuai. Tekan **Tutup**.', '.bd-detail-close'), Tk('Salma sudah ada di grup. Tekan **Konfirmasi Masuk** pada Salma saja.', di('.bd-peserta', 'Salma', '.bd-konfirmasi'))];
  cari1('g1').data.admin_detail_after_sales = detailAS(-11, 'Salma (contoh)');
  cari1('g2').langkah = [Tk('Lihat label paketnya. Tekan **Konfirmasi Masuk** pada Ahmad **Platinum**.', di('.bd-peserta', 'Platinum', '.bd-konfirmasi'))];
  cari1('g3').langkah = null; /* jawaban benarnya tidak menekan apa pun: hanya dikerjakan sendiri */
  [['m1', 'peserta', 'Peserta (isi ID peserta)', '9001', 'Nomor WA tidak aktif'], ['m2', 'pengajar', 'Pengajar (isi email)', 'fulan@contoh.invalid', 'Jadwal periode baru belum diisi']].forEach(function (m) {
    cari1(m[0]).langkah = [Tk('Tekan **Catat masalah sendiri**.', '.isu-manual summary'), I('Di kotak pertama, pilih **' + m[2] + '**.', '#isuFEntitas', m[1]), I('Tekan kotak kedua, ketik **' + m[3] + '**.', '#isuFRujukan', m[3], true), I('Di **Masalahnya apa**, ketik **' + m[4] + '**.', '#isuFJudul', m[4], true), Tk('Tekan **Simpan masalah**.', '#isuForm button[type="submit"]')];
  });
  var TAB_V = Tk('Tekan tab **Verifikasi**.', '[data-dm-antre="verifikasi"]');
  cari1('v1').langkah = [TAB_V, Tk('Uang cocok dan data lengkap. Tekan **Bukti valid, konfirmasi**.', '.dmv-tombol-biru'), Tk('Tekan **Ya, bukti valid**.', '.dmv-tombol-biru')];
  cari1('v2').langkah = [TAB_V, Tk('Nominalnya kurang. Tekan **Minta bukti ulang**.', '.dmv-tombol-merah'), Tk('Tekan **Ya, minta unggah ulang**.', '.dmv-tombol-merah')];
  cari1('v3').langkah = [TAB_V, Tk('Tombol konfirmasi mati karena jam kosong. Tekan **Edit**.', '.dmv-verif-detail .dmv-secondary', 'Edit'), I('Di **Jam mulai**, ketik **05:00**.', '.dmv-dialog [name="jam_diminta"]', '05:00', true), Tk('Tekan **Simpan perubahan**.', '.dmv-dialog .dmv-primary')];
  [['f1', 'terhubung', 'Terhubung', 'Masih pikir-pikir'], ['f2', 'minta_follow_up', 'Minta dihubungi lagi', 'Kabari habis gajian'], ['f3', 'tidak_terhubung', 'Tidak terhubung', 'Telepon tidak diangkat']].forEach(function (m) {
    var a = [Tk('Di kartu Rahma, tekan **Catat follow-up**.', '.dmv-catat'), I('Di **Hasil**, pilih **' + m[2] + '**.', '.dmv-dialog [name="hasil"]', m[1])];
    if (m[0] === 'f2') a.push(I('Isi **Tanggal follow-up berikutnya** dengan tanggal yang ia sebut.', '.dmv-dialog [name="berikutnya"]', tanggalDua(), true));
    a.push(I('Di **Catatan**, ketik **' + m[3] + '**.', '.dmv-dialog [name="catatan"]', m[3], true), Tk('Tekan **Simpan follow-up**.', '.dmv-form-footer .dmv-primary'));
    cari1(m[0]).langkah = a;
  });
  function tanggalDua() { var d = new Date(); d = new Date(d.getFullYear(), d.getMonth() + (d.getDate() < 2 ? 0 : 1), 2, 12); return d.toISOString().slice(0, 10); }

  /* Langkah yang menyimpan sesuatu baru lanjut bila panggilannya benar-benar terjadi (nomor langkah, atau dari belakang bila negatif). */
  var BUTUH = { g1: { '-1': 'admin_konfirmasi_masuk_grup' }, g2: { '-1': 'admin_konfirmasi_masuk_grup' }, e1: { '-1': 'admin_update_after_sales' }, r1: { '-1': 'admin_kembalikan_ke_dm' },
    s1: { '-1': 'sertifikat_batal' }, h1: { 0: 'admin_hapus_after_sales', '-1': 'admin_pulihkan_after_sales' }, p1: { 3: 'admin_tempatkan_jadwal' }, u1: { 3: 'admin_buat_daftar_ulang', 5: 'admin_verifikasi_daftar_ulang' }, u2: { 4: 'admin_buat_daftar_ulang', 6: 'admin_verifikasi_daftar_ulang' }, u3: { 3: 'admin_cuti_pindah_periode' }, k1: { '-1': 'admin_murid_dihubungi' },
    m1: { '-1': 'admin_buat_isu' }, a1: { '-1': 'suara_kirim' }, a2: { '-1': 'suara_kirim' }, m2: { '-1': 'admin_buat_isu' }, t1: { '-2': 'buat_draf_peserta' }, t2: { '-2': 'buat_draf_peserta' }, t3: { '-2': 'buat_draf_peserta' },
    v1: { '-1': 'dm_verifikasi_bukti' }, v2: { '-1': 'dm_minta_bukti_ulang' }, v3: { '-1': 'dm_edit_pendaftaran' }, f1: { '-1': 'dm_catat_aktivitas' }, f2: { '-1': 'dm_catat_aktivitas' }, f3: { '-1': 'dm_catat_aktivitas' },
    c1: { '-1': 'dm_tandai_closing_v5' }, x1: { 0: 'dm_pindahkan_ke_sampah' },
    q1: { '-1': 'lapor_bug_jawab' }, q2: { '-1': 'lapor_bug_tidak_tahu' }, q3: { '-1': 'lapor_bug_jawab' }, q4: { '-1': 'lapor_bug_tidak_tahu' } };
  function pasangButuh() {
    LAYAR.forEach(function (s) { var b = BUTUH[s.id]; if (b && s.langkah) Object.keys(b).forEach(function (i) { s.langkah[(Number(i) + s.langkah.length) % s.langkah.length].butuh = b[i]; }); });
  }

  /* --- Keduanya: pertanyaan soal laporan bug --- */
  var TUJUAN_Q = [{ email: 'guru@contoh.invalid', nama: 'Ustadz Fulan', urusan: 'pelapor', jenis: 'pelapor' }, { email: 'rekan@contoh.invalid', nama: 'Admin lain', urusan: 'peserta lain', jenis: 'petugas' }];
  function soalBug(id, peran, tahu, tanya, jawabnya) {
    var kini = new Date().toISOString();
    return { id: id, peran: peran, judul: tahu ? 'Jawab pertanyaan soal bug' : 'Tidak tahu? Teruskan pertanyaannya', hash: peran === 'aftersales' ? '#dashboard' : '#dealmaker',
      cerita: 'Ustadz Fulan melaporkan bug. Pembina bertanya kepada Anda: "' + tanya + '" ' + (tahu ? 'Anda tahu jawabannya: ' + jawabnya + '.' : 'Anda tidak tahu. Yang tahu: Ustadz Fulan, guru yang melapor.'),
      bantu: 'Tekan "Baca dan jawab" di kartu pertanyaan. ' + (tahu ? 'Ketik jawabannya, lalu Kirim jawaban.' : 'Tekan "Saya tidak tahu", pilih Ustadz Fulan, lalu Kirim.'),
      data: { lapor_bug_tujuan: TUJUAN_Q, lapor_bug_daftar: { owner: false, laporan: [], tugas: [{ id: 0, nama: 'Ustadz Fulan (contoh)', catatan: 'Data murid contoh tidak sesuai.', harapan: '', ada_gambar: false, status: 'dikerjakan', dibuat_at: kini, tanya_at: id, pertanyaan: tanya,
        pesan: [{ dari: 'Pembina', ke: 'Anda', jenis: 'tanya', isi: tanya, at: kini, saya: false }] }] } },
      langkah: [Tk('Kartu ini muncul bila ada pertanyaan untuk Anda. Tekan **Baca dan jawab**.', '#mtoKabar .lb-jawab')].concat(tahu
        ? [I('Ketik jawabannya: **' + jawabnya + '**.', '#lbJawab', jawabnya, 1), Tk('Tekan **Kirim jawaban**.', 'dialog.lb .lb-dua .lb-b', 'Kirim jawaban')]
        : [Tk('Tekan **Saya tidak tahu**.', 'dialog.lb .lb-dua .lb-b', 'Saya tidak tahu'), C('Pilih **Ustadz Fulan**, yang melapor.', 'dialog.lb input[value="guru@contoh.invalid"]'), Tk('Tekan **Kirim**. Pertanyaannya pindah ke Ustadz Fulan.', 'dialog.lb .lb-dua .lb-utama', 'Kirim')]),
      periksa: function (rec) {
        var j = hanya(rec, 'lapor_bug_jawab').pop(), t = hanya(rec, 'lapor_bug_tidak_tahu').pop();
        if (tahu) return !j ? 'Belum ada jawaban yang dikirim.' : cocok(j.a.p_jawaban, jawabnya) ? null : 'Jawabannya seharusnya "' + jawabnya + '", tertulis "' + j.a.p_jawaban + '".';
        return !t ? 'Di soal ini Anda tidak tahu. Tekan "Saya tidak tahu".' : t.a.p_ke === 'guru@contoh.invalid' ? null : 'Seharusnya diteruskan ke Ustadz Fulan.';
      } };
  }
  LAYAR = LAYAR.concat([
    soalBug('q1', 'aftersales', true, 'Apakah Citra sudah memperpanjang paketnya?', 'Sudah, tadi pagi'), soalBug('q2', 'aftersales', false, 'Jam berapa Citra biasanya belajar?'),
    soalBug('q3', 'dealmaker', true, 'Rahma mendaftar paket apa?', 'Gold, 1 bulan'), soalBug('q4', 'dealmaker', false, 'Jam berapa Rahma biasanya belajar?')]);

  /* --- Target siklus: membaca yang tertinggal, lalu mencatat alasannya. Angkanya karangan. --- */
  function targetContoh(peran, kpi) {
    return { nama: 'Anda', peran: peran, mulai: tgl(-9), akhir: tgl(20), hari_ini: tgl(0), hari_ke: 10, hari_total: 30, catatan: [], kpi: kpi.map(function (k, i) { return Object.assign({ id: -i - 1, satuan: 'angka', arah: 'naik', kumulatif: true, manual: false, standar: false }, k); }) };
  }
  LAYAR.push(
    { id: 'a1', peran: 'aftersales', judul: 'Target Anda: tanya alasan berhenti', hash: '#tugas', cerita: 'Di kartu target, alasan berhenti masih 0. Salma (contoh) tidak lanjut, dan di WhatsApp menjawab: uangnya belum ada. Catat alasannya.',
      data: { target_saya: function () { return targetContoh('aftersales', [{ kode: 'as_alasan', nama: 'Alasan berhenti tercatat', satuan: 'persen', kumulatif: false, target: 100, nilai: hilang('suara_kirim') ? 50 : 0 }]); },
        berhenti_daftar: function () { return [{ nama: 'Salma (contoh)', periode: 'P10', gelombang: 'G1', berakhir: tgl(-2), wa: '', tercatat: hilang('suara_kirim') }, { nama: 'Umar (contoh)', periode: 'P10', gelombang: 'G1', berakhir: tgl(-3), wa: '', tercatat: false }]; } },
      langkah: [Tk('Ini target Anda. Tekan tulisan **belum ditanya alasannya** untuk melihat nama-namanya.', '#tsTarget summary'), Tk('Di nama Salma, tekan **Catat alasan**.', di('#tsTarget .ar-item', 'Salma', 'button', 'Catat alasan')),
        I('Di **Alasan utamanya**, pilih **Biaya**.', '#lbAlasan', 'Biaya'), Tk('Tekan **Kirim**.', 'dialog.lb .lb-utama', 'Kirim')],
      periksa: function (rec) { var k = hanya(rec, 'suara_kirim').pop(); if (!k) return 'Alasannya belum dikirim.'; if (k.a.p_jenis !== 'berhenti' || !/Salma/.test(k.a.p_tentang)) return 'Yang dicatat seharusnya Salma, peserta berhenti.'; return k.a.p_kategori === 'Biaya' ? null : 'Alasan Salma adalah Biaya.'; } },
    { id: 'a2', peran: 'dealmaker', judul: 'Target Anda: catat calon yang batal', hash: '#tugas', cerita: 'Lihat kartu target di halaman Tugas: yang merah berarti tertinggal. Lalu catat bahwa Hasan (contoh) batal mendaftar karena masih ragu.',
      data: { target_saya: function () { return targetContoh('dealmaker', [{ kode: 'x1', nama: 'Peserta baru', target: 12, nilai: 2 }, { kode: 'x2', nama: 'Omzet peserta baru', satuan: 'rupiah', target: 3000000, nilai: 1500000 }]); } },
      langkah: [Tk('Di kartu ini terlihat berapa lagi yang harus dikejar per hari. Sekarang tekan **Catat calon yang batal**.', '#tsTarget button', 'Catat calon yang batal'), I('Ketik namanya: **Hasan**.', '#lbOrang', 'Hasan', true),
        I('Di **Alasan utamanya**, pilih **Masih ragu**.', '#lbAlasan', 'Masih ragu'), Tk('Tekan **Kirim**.', 'dialog.lb .lb-utama', 'Kirim')],
      periksa: function (rec) { var k = hanya(rec, 'suara_kirim').pop(); if (!k) return 'Belum dikirim.'; if (k.a.p_jenis !== 'batal' || !/Hasan/i.test(k.a.p_tentang)) return 'Yang dicatat seharusnya Hasan, calon peserta batal.'; return k.a.p_kategori === 'Masih ragu' ? null : 'Alasan Hasan: Masih ragu.'; } }
  );
  /* Urutan belajar mengikuti alur kerja. */
  LAYAR = LAYAR.concat(LAYAR_AS, LAYAR_DM);
  var URUT = ['a1', 'a2', 'g1', 'g2', 'g3', 'e1', 'p1', 'u1', 'u2', 'u3', 'k1', 'k2', 's1', 'r1', 'h1', 'm1', 'm2', 't1', 't2', 't3', 'v1', 'v2', 'v3', 'f1', 'f2', 'f3', 'c1', 'x1', 'q1', 'q2', 'q3', 'q4'];
  LAYAR.sort(function (a, b) { return URUT.indexOf(a.id) - URUT.indexOf(b.id); });
  pasangButuh();

  /* ================= Penghubung dengan mode latihan ================= */
  var KUNCI = 'mto_kasus', SIMPAN = 'mto_akademi';
  function T() { return window.MTO_TRIAL; }
  function baca(st, k) { try { return st.getItem(k) || ''; } catch (e) { return ''; } }
  function tulis(st, k, v) { try { if (v == null) st.removeItem(k); else st.setItem(k, v); } catch (e) { /* abaikan */ } }
  function emailSesi() {
    try { return String(JSON.parse(localStorage.getItem('sb-bvltmjurkgnzmwtgdaic-auth-token')).user.email || '').toLowerCase(); } catch (e) { return ''; }
  }
  var CATAT = 'mto_kasus_log', catatan = []; /* panggilan ke database selama soal ini, untuk menilai jawaban */
  var kunciAwal = baca(sessionStorage, KUNCI);
  try { if (kunciAwal.split('|')[1] === 'sendiri') catatan = JSON.parse(baca(sessionStorage, CATAT)) || []; } catch (e) { catatan = []; }
  function aktif() {
    var id = baca(sessionStorage, KUNCI).split('|')[0];
    if (!id || !T() || !T().latihan()) return null;
    return LAYAR.filter(function (x) { return x.id === id; })[0] || null;
  }
  function mandiri() { return baca(sessionStorage, KUNCI).split('|')[1] === 'sendiri'; }
  window.MTO_CONTOH = {
    data: function (fn, args) {
      var s = aktif(); if (!s) return null;
      catatan.push({ f: fn, a: args || {} });
      if (baca(sessionStorage, KUNCI) === kunciAwal) tulis(sessionStorage, CATAT, JSON.stringify(catatan)); /* halaman lama jangan menimpa soal yang baru */
      var d = s.data[fn];
      if (d === undefined || d === null) return null;
      return typeof d === 'function' ? d(args || {}) : d;
    },
    tanyaBug: function () { var s = aktif(); return !!(s && s.data.lapor_bug_daftar); },
    target: function () { var s = aktif(); return !!(s && s.data.target_saya); },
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
      /* di dalam jendela formulir: menempel di atas isinya, supaya tidak menutupi isian */
      '#akKartu.ak-di-dialog{position:static;flex:none;max-width:none;margin:8px;max-height:45vh;overflow:auto;box-shadow:none;grid-column:1/-1}' +
      'body.ak-ada::after{content:"";display:block;height:150px}body.ak-ada .dm-bukti{display:none}' +
      '#akPandu{pointer-events:auto}';
    document.head.appendChild(s);
  }

  function peranSendiri() {
    var a = window.MTO_ADMIN;
    if (!a) return '';
    var t = document.body.getAttribute('data-tampilan') || a.peran;
    return t === 'aftersales' || t === 'dealmaker' ? t : ''; /* tampilan Pembina tidak diberi panduan detail */
  }

  var dlg, peranPilih, lain = {};
  function tutup() { if (dlg) { if (dlg.open) dlg.close(); dlg.remove(); dlg = null; } }
  function layar(judul, kembali, saatTutup) {
    gaya(); tutup();
    dlg = el('dialog', 'ak'); var isi = el('div', 'ak-isi');
    dlg.appendChild(isi); document.body.appendChild(dlg);
    dlg.addEventListener('close', function () { if (this === dlg) { tutup(); if (saatTutup) saatTutup(); } });
    var atas = el('div', 'ak-baris');
    if (kembali) atas.appendChild(tombol('', '‹ Kembali', kembali));
    atas.appendChild(tombol('', saatTutup ? 'Keluar latihan' : 'Tutup', function () { tutup(); if (saatTutup) saatTutup(); }));
    isi.append(atas, el('h2', '', judul));
    dlg.showModal();
    return isi;
  }

  function beranda() {
    peranPilih = peranSendiri(); if (!peranPilih) { tutup(); return; }
    var isi = layar('Latihan ' + (peranPilih === 'aftersales' ? 'After Sales' : 'Deal Maker')), n = nilai();
    var ly = LAYAR.filter(function (x) { return x.peran === peranPilih; });
    function hitung(arr, awal) { return arr.filter(function (x) { return n[awal + x.id]; }).length; }
    var berikut = ly.filter(function (x) { return !n['l:' + x.id]; })[0];
    isi.appendChild(el('p', '', hitung(ly, 'l:') + ' dari ' + ly.length + ' praktik selesai. Orangnya contoh, tidak ada yang disimpan.'));
    if (berikut) isi.appendChild(tombol('ak-utama', 'Mulai: ' + berikut.judul, function () { mulaiLayar(berikut); }));
    ly.forEach(function (s) { isi.appendChild(tombol('ak-item', (n['l:' + s.id] ? '✓ ' : '') + s.judul, function () { mulaiLayar(s); })); });
    if (lain.misi) isi.appendChild(tombol('', 'Misi absen dan latihan bebas', function () { tutup(); lain.misi(); }));
  }

  function mulaiLayar(s, sendiri) {
    var t = T(); if (!t) return;
    t.nyalakan(); t.bersih(); tulis(sessionStorage, CATAT, null);
    tulis(sessionStorage, KUNCI, s.id + (sendiri || !s.langkah ? '|sendiri' : '|pandu') + '|' + Date.now());
    if (location.hash !== s.hash) history.replaceState(null, '', location.pathname + location.search + s.hash);
    location.reload(); /* supaya halaman mengambil data contoh sejak awal */
  }
  function berikutnya(s) { var ly = LAYAR.filter(function (x) { return x.peran === s.peran; }); return ly[ly.indexOf(s) + 1]; }
  function akhiri() { tulis(sessionStorage, KUNCI, null); var t = T(); if (t) t.akhiri(); }

  /* Kuis: satu soal per layar, langsung ada pembahasan; yang salah bisa diulang. */
  /* ---------- Pemandu: tombol bergaris kuning, ketukan lain ditahan, lanjut sendiri ----------
   * Gayanya sama dengan latihan guru (.ct-* di css/tur.css). */
  var J = null; /* { s, i, lapis, target, klik } */
  function hentikanPandu() { if (!J) return; clearInterval(J.jam); if (J.target) J.target.classList.remove('ct-target'); J.lapis.remove(); J = null; document.body.classList.remove('mto-contoh'); }
  function mulaiPandu(s) {
    var lapis = el('div', 'ct ct-pandu'), kt = el('div', 'ct-kartu'); lapis.id = 'akPandu';
    J = { s: s, i: 0, lapis: lapis, target: null };
    J.atas = el('p', 'ct-atas'); J.teks = el('p', 'ct-teks'); J.salah = el('p', 'ct-salah'); J.salah.hidden = true; J.salah.setAttribute('role', 'alert'); J.teks.setAttribute('aria-live', 'polite');
    J.ketik = tombol('ct-ketik', 'Ketikkan untuk saya', function () {
      var l = J.s.langkah[J.i], e = l && l.s(); if (!e) return;
      e.value = l.mau; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); J.isiAt = 0;
    });
    var aksi = el('div', 'ct-aksi');
    J.lewati = tombol('ct-kecil', 'Lewati langkah', function () { maju(); });
    aksi.append(tombol('ct-kecil', 'Lihat soal', function () { soalPembuka(s, true); }), J.ketik, J.lewati, tombol('ct-kecil', 'Keluar', akhiri));
    kt.append(J.atas, J.teks, J.salah, aksi, el('div', 'ct-jari', '👇')); lapis.appendChild(kt);
    masuk(0); J.jam = setInterval(detak, 150); detak();
  }
  function tulisTeks(e, t) { e.textContent = ''; e.appendChild(tebal(t)); }
  function masuk(i) { J.i = i; J.baru = true; J.klik = false; J.awal = catatan.length; J.isiAt = 0; J.lalu = undefined; J.sejak = Date.now(); if (J.target) J.target.classList.remove('ct-target'); J.target = null; J.salah.hidden = true; J.lewati.hidden = true; }
  function maju() { if (!J) return; if (J.i + 1 < J.s.langkah.length) { masuk(J.i + 1); detak(); } else { var s = J.s; hentikanPandu(); setTimeout(function () { selesaiPandu(s); }, 700); } }
  /* Kartu diselipkan di atas baris target; di bilah tetap (menu bawah) kartu tidak disisipkan ke dalamnya. */
  function sisipkan(e) {
    var n = e.closest('label') || e;
    while (n.parentElement && !n.parentElement.matches('form, body, dialog, .bd-detail-box, #pkPanelIsi, .dmv-dialog-head')) {
      var g = getComputedStyle(n.parentElement);
      if ((g.display === 'block' || (g.display === 'flex' && g.flexDirection === 'column')) && !n.parentElement.matches('label, button')) break;
      n = n.parentElement;
    }
    if (n.tagName === 'SUMMARY') n = n.parentElement;
    if (n.previousElementSibling === J.lapis || !n.parentNode) return;
    J.lapis.style.gridColumn = '1 / -1';
    n.parentNode.insertBefore(J.lapis, n);
  }
  function detak() {
    if (!J || (dlg && dlg.open)) return;
    if (J.klik) { /* sebelum mencari target: tombol yang ditekan bisa langsung hilang */
      var perlu = J.s.langkah[J.i].butuh;
      if (!perlu || hanya(catatan.slice(J.awal), perlu).length) { maju(); return; }
      if (Date.now() - J.klikPada < 2500) return;
      J.klik = false; J.salah.textContent = 'Belum tersimpan. Periksa isiannya, lalu tekan sekali lagi.'; J.salah.hidden = false;
    }
    var l = J.s.langkah[J.i], e = l.s();
    if (!e) {
      /* Target belum muncul (masih memuat). Terlalu lama: kartu tetap tampil dan boleh dilewati. */
      document.body.classList.remove('mto-contoh');
      if (Date.now() - J.sejak > 5000) {
        J.lewati.hidden = false; J.ketik.hidden = true; tulisTeks(J.teks, l.t); J.salah.textContent = 'Tombolnya belum terlihat. Tunggu sebentar, atau tekan "Lewati langkah".'; J.salah.hidden = false;
        var d = document.querySelectorAll('dialog[open]:not(.ak):not(.tur)'), rumah = d.length ? d[d.length - 1] : (document.getElementById('konten') || document.body);
        if (!J.lapis.isConnected) rumah.insertBefore(J.lapis, rumah.firstChild);
      }
      return;
    }
    if (J.target !== e) { if (J.target) J.target.classList.remove('ct-target'); J.target = e; e.classList.add('ct-target'); }
    else if (!e.classList.contains('ct-target')) e.classList.add('ct-target');
    sisipkan(e);
    document.body.classList.add('mto-contoh');
    if (J.baru) {
      J.baru = false; J.atas.textContent = 'Langkah ' + (J.i + 1) + ' dari ' + J.s.langkah.length; tulisTeks(J.teks, l.t); J.ketik.hidden = !l.ketik; J.salah.hidden = true; J.lewati.hidden = true;
      J.lapis.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    J.sejak = Date.now();
    if (l.centang) { if (e.checked) maju(); return; }
    if (l.mau !== undefined) {
      if (e.value !== J.lalu) { J.lalu = e.value; J.isiAt = Date.now(); J.salah.hidden = true; }
      if (String(e.value).trim().toLowerCase() === l.mau.toLowerCase()) {
        if (l.ketik && Date.now() - J.isiAt < 900) return;
        if (l.ketik) e.blur(); maju();
      } else if (e.value && document.activeElement !== e && l.ketik) { J.salah.textContent = 'Tertulis "' + e.value + '". Yang diminta "' + l.mau + '".'; J.salah.hidden = false; }
      return;
    }
  }
  ['click', 'mousedown'].forEach(function (jenis) {
    document.addEventListener(jenis, function (ev) {
      if (!J || (dlg && dlg.open) || !J.target || !terlihat(J.target) || !terlihat(J.lapis)) return;
      var t = ev.target, lbl = J.target.closest('label'), kena = J.target.contains(t) || (lbl && lbl.contains(t));
      if (jenis === 'mousedown' && J.target === document.activeElement) return;
      if (J.lapis.contains(t)) return;
      if (kena) { if (jenis === 'click' && J.s.langkah[J.i].mau === undefined && !J.s.langkah[J.i].centang) { var yang = J.i; setTimeout(function () { if (J && J.i === yang) { J.klik = true; J.klikPada = Date.now(); detak(); } }, 60); } return; }
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (jenis === 'click') { J.salah.textContent = 'Bukan di situ. Tekan yang bergaris kuning.'; J.salah.hidden = false; }
    }, true);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !J || !/^(INPUT|SELECT)$/.test(e.target.tagName)) return;
    e.preventDefault(); e.stopPropagation(); if (e.target.tagName === 'INPUT') e.target.blur();
  }, true);

  /* ---------- Layar soal dan hasil ---------- */
  function soalPembuka(s, sedang) {
    var isi = layar(s.judul, null, sedang ? null : akhiri);
    isi.appendChild(el('p', '', s.cerita));
    if (sedang) { isi.appendChild(tombol('ak-utama', 'Lanjutkan', tutup)); return; }
    isi.appendChild(el('p', '', 'Tombol yang harus ditekan diberi garis kuning. Ikuti satu per satu. Orangnya contoh, data asli tidak berubah.'));
    isi.appendChild(tombol('ak-utama', 'Mulai, tunjukkan caranya', function () { tutup(); mulaiPandu(s); }));
  }
  function selesaiPandu(s) {
    document.querySelectorAll('dialog.dmv-dialog[open], dialog.bd-detail-dialog[open], dialog.lb[open]').forEach(function (d) { d.close(); d.remove(); });
    var kurang = s.periksa(catatan), next = berikutnya(s);
    if (kurang) { /* ada langkah yang dilewati */
      var x = layar('Belum selesai', null, akhiri);
      x.append(el('p', '', kurang), tombol('ak-utama', 'Ulangi panduannya', function () { mulaiLayar(s); }), tombol('', 'Keluar latihan', akhiri));
      return;
    }
    var isi = layar('Benar ✓', null, akhiri);
    isi.appendChild(el('p', '', 'Sudah paham caranya? Sekarang coba sendiri tanpa penunjuk.'));
    isi.append(tombol('ak-utama', 'Coba sendiri', function () { mulaiLayar(s, true); }), tombol('', 'Belum, ulangi panduannya', function () { mulaiLayar(s); }));
    if (next) isi.appendChild(tombol('', 'Lewati, ke: ' + next.judul, function () { mulaiLayar(next); }));
    isi.appendChild(tombol('', 'Keluar latihan', akhiri));
  }

  /* ---------- Coba sendiri: hanya soal, tanpa sorotan ---------- */
  var kartu, hasil, ciut = false, pembuka = false;
  function buatKartu(s) {
    kartu = el('div'); kartu.id = 'akKartu'; kartu.setAttribute('role', 'region'); kartu.setAttribute('aria-label', 'Soal latihan');
    var badan = el('div');
    var judul = tombol('ak-judul', '✎ Coba sendiri: ' + s.judul + '  ▾', function () { ciut = !ciut; badan.hidden = ciut; });
    judul.style.cssText = 'width:100%;text-align:left;font-weight:700;border:0;background:none;padding:0';
    hasil = el('p'); hasil.setAttribute('role', 'status'); hasil.style.fontWeight = '600';
    var next = berikutnya(s);
    var lanjut = tombol('ak-utama', next ? 'Praktik berikutnya' : 'Selesai latihan', function () { if (next) mulaiLayar(next); else akhiri(); });
    lanjut.hidden = true;
    var baris = el('div', 'ak-baris');
    baris.append(tombol('ak-utama', 'Periksa jawaban', function () {
      var salah = s.periksa(catatan);
      hasil.textContent = salah ? '✗ ' + salah : '✓ Benar! Anda sudah bisa.';
      lanjut.hidden = !!salah;
      if (!salah) tandai('l:' + s.id);
    }));
    if (s.langkah) baris.appendChild(tombol('', 'Bantu saya', function () { mulaiLayar(s); }));
    baris.append(tombol('', 'Ulang', function () { mulaiLayar(s, true); }), tombol('', 'Akhiri', akhiri), lanjut);
    badan.append(el('p', '', s.cerita), hasil, baris);
    kartu.append(judul, badan);
  }
  function jaga() {
    if (T() && !T().latihan()) tulis(sessionStorage, KUNCI, null); /* latihan sudah berakhir: soal jangan muncul lagi nanti */
    var s = aktif();
    if (!s || !window.MTO_ADMIN || !document.body) { if (kartu) kartu.remove(); hentikanPandu(); return; }
    gaya();
    if (!mandiri()) { if (!pembuka && !J && !document.querySelector('dialog.tur[open]')) { pembuka = true; soalPembuka(s); } return; }
    document.body.classList.add('ak-ada');
    if (!kartu) buatKartu(s);
    var buka = document.querySelectorAll('dialog[open]:not(.tur):not(.ak)'), rumah = buka.length ? buka[buka.length - 1] : document.body;
    kartu.classList.toggle('ak-di-dialog', !!buka.length);
    if (kartu.parentNode !== rumah) { if (buka.length) rumah.insertBefore(kartu, rumah.firstChild); else rumah.appendChild(kartu); }
  }
  setInterval(jaga, 500);

  window.MTO_AKADEMI = {
    ada: function () { return !!peranSendiri(); },
    buka: function (opsi) { lain = opsi || {}; peranPilih = null; beranda(); },
    data: { layar: LAYAR }
  };
})();
