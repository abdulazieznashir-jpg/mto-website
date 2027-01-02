/* Kesepakatan staf: Surat Kesepakatan Kerja (jam paten), Mukafa'ah, Bonus, Perjanjian Kerja Sama.
 * Staf: kartu "Kesepakatan Anda" di halaman Tugas + strip pengingat di semua halaman; formulir di lembar penuh.
 * Owner: kartu "Kesepakatan staf" di halaman Tim: tawarkan, lihat, setujui, minta revisi, cetak.
 * Data lewat RPC ks_* ; foto tanda tangan di storage privat "kesepakatan/<email>/...". */
(function () {
  'use strict';
  var ST = { data: null, owner: null, sibuk: false };
  var JENIS = {
    kerja: 'Surat Kesepakatan Kerja',
    kontrak: 'Perjanjian Kerja Sama',
    mukafaah: "Kesepakatan Mukafa'ah",
    bonus: 'Kesepakatan Bonus',
    pilihan: 'Pembaruan Akad Kerja'
  };
  var STATUS = {
    ditawarkan: ['Menunggu diisi staf', 'tunda'], diisi: ['Menunggu persetujuan Pembina', 'jalan'],
    berlaku: ['Berlaku', 'ok'], ditolak: ['Ditolak staf', 'hambat']
  };
  var HARI = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu', 'Ahad'];
  var PIHAK_PERTAMA = 'Abdul Aziez, selaku Pembina Mahkota Tahfizh Online';
  var NAMA_LENGKAP = { 'nurushofwilcans@gmail.com': 'Nurul Sofwil Khairiyah', 'nafaaliffauziah@gmail.com': 'Nafa Alif Fauziah' };
  var POSISI = { dealmaker: 'Admin Deal Maker', aftersales: 'Admin After Sales', koordinator: 'Koordinator Pengajar', medsos: 'Admin Media Sosial', hrd: 'HRD', qc: 'Quality Control', lainnya: 'Staf' };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sb() { return window.MTO_ADMIN && window.MTO_ADMIN.sb; }
  function lihatSebagai() { return (window.MTO_LIHAT_SEBAGAI && window.MTO_LIHAT_SEBAGAI()) || null; }
  function owner() { return !!(window.MTO_ADMIN && window.MTO_ADMIN.peran === 'owner') && !lihatSebagai(); }
  function rpc(n, a) {
    var lihat = lihatSebagai();
    if (lihat && !(n !== 'ks_saya' && (window.MTO_TRIAL && window.MTO_TRIAL.aktif()))) {
      if (n !== 'ks_saya') return Promise.reject(new Error('Mode lihat: tombol hanya bisa ditekan oleh admin itu sendiri.'));
      a = { p_email: lihat, p_fungsi: n, p_args: {} }; n = 'owner_lihat_sebagai';
    }
    return Promise.resolve(sb().rpc(n, a || {})).then(function (r) { if (r.error) throw new Error(r.error.message || 'Gagal'); return r.data; });
  }
  function rupiah(n) { return n == null || n === '' ? '—' : 'Rp' + Number(n).toLocaleString('id-ID'); }
  function tgl(ymd) {
    if (!ymd) return '—';
    try { return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(String(ymd).length <= 10 ? ymd + 'T12:00:00+07:00' : ymd)); } catch (e) { return ymd; }
  }
  function tambahBulan(ymd, n) {
    var d = new Date(ymd + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + Number(n || 0)); d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  }
  function hariIni() { return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10); }
  function chip(st) { var s = STATUS[st] || [st, 'kosong']; return '<span class="ts-chip ts-chip-' + s[1] + '">' + esc(s[0]) + '</span>'; }

  /* ---------- Isi dokumen ---------- */
  function teksJamPaten(jp, sesi) {
    var peta = {}; (sesi || []).forEach(function (x) { peta[x.no] = x; });
    var baris = [];
    for (var h = 1; h <= 7; h++) {
      var arr = (jp && jp[h]) || [];
      if (!arr.length) continue;
      baris.push('<li><b>' + HARI[h] + '</b>: ' + arr.slice().sort().map(function (n) {
        var x = peta[n]; return x ? esc(x.nama) + ' (' + esc(x.mulai.replace(':', '.')) + '–' + esc(x.selesai.replace(':', '.')) + ')' : 'Sesi ' + n;
      }).join(', ') + '</li>');
    }
    return baris.length ? '<ul class="ks-ul">' + baris.join('') + '</ul>' : '<p><i>Belum dipilih.</i></p>';
  }
  function pasal(judul, isi) { return '<h4>' + esc(judul) + '</h4>' + isi; }
  /* ---------- Negosiasi ---------- */
  var TOPIK = {
    kerja: ['Tanggal mulai', 'Posisi', 'Jam kerja dan izin', 'Hari libur'],
    kontrak: ['Lama kerja sama', 'Tanggal mulai', 'Posisi dan tugas', "Mukafa'ah", 'Pemberitahuan berakhir'],
    mukafaah: ["Nominal mukafa'ah", "Mukafa'ah setelah lulus trial", 'Lama trial', 'Target omzet', 'Tanggal pembayaran', 'Tanggal mulai'],
    bonus: ['Target omzet', 'Besaran bonus', 'Fee closing', 'Jam dan batas kerja', 'Tugas dan kewajiban'],
    pilihan: ["Mukafa'ah", 'Jobdesk', 'Ketentuan', 'Tanggal penyaluran']
  };
  var PUTUSAN = { terima: ['Diterima', 'ok'], tawar_balik: ['Ditawar balik', 'jalan'], tolak: ['Tidak disetujui', 'hambat'] };
  function negoMenunggu(d) { var n = d.nego || []; return d.status === 'ditawarkan' && !!n.length && n[n.length - 1].dari === 'staf'; }
  function riwayatNego(d) {
    var n = d.nego || [];
    if (!n.length) return '';
    return '<div class="ks-nego-riwayat"><p class="ks-langkah">Riwayat negosiasi</p>' + n.map(function (r) {
      var p = PUTUSAN[r.putusan];
      return '<div class="ks-nego-item ks-nego-' + (r.dari === 'owner' ? 'owner' : 'staf') + '"><small>' + (r.dari === 'owner' ? 'Pembina' : 'Pihak Kedua') + ' · ' + esc(tgl(r.at)) + '</small>' +
        (p ? '<span class="ts-chip ts-chip-' + p[1] + '">' + p[0] + '</span>' : '') +
        (r.poin || []).map(function (x) { return '<p><b>' + esc(x.topik) + ':</b> ' + esc(x.usulan) + '<br><em>Alasan: ' + esc(x.alasan) + '</em></p>'; }).join('') +
        (r.pesan ? '<p>' + esc(r.pesan) + '</p>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function barisNego(jenis) {
    return '<div class="ks-nego-poin" data-ks-poin><label class="ks-label">Yang dinegosiasikan<select name="topik">' +
      (TOPIK[jenis] || []).concat('Lainnya').map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      '<label class="ks-label">Usulan Anda<input type="text" name="usulan" maxlength="500" placeholder="Contoh: Rp2.500.000 per bulan"></label>' +
      '<label class="ks-label">Alasan<textarea name="alasan" rows="2" maxlength="500"></textarea></label>' +
      '<button type="button" class="ts-tautan ts-tautan-tombol" data-ks-poin-hapus>Hapus poin ini</button></div>';
  }
  function bukaNego(id) {
    var d = (ST.data.dokumen || []).filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var el = lembar('Negosiasi · ' + JENIS[d.jenis], riwayatNego(d) +
      '<div class="ks-form"><div data-ks-poin-daftar>' + barisNego(d.jenis) + '</div>' +
      '<button type="button" class="ts-tombol ts-tombol-kedua" data-ks-poin-tambah>+ Tambah poin</button>' +
      '<label class="ks-label">Pesan untuk Pembina (boleh dikosongkan)<textarea name="pesan" rows="2" maxlength="1000"></textarea></label>' +
      '<p class="ts-catatan-kecil">Selama menunggu balasan, dokumen ini belum bisa disetujui. Usulan bisa Anda tarik kapan saja sebelum dibalas.</p>' +
      '<p class="ks-pesan" role="status"></p><div class="ks-aksi"><button type="button" class="ts-tombol ts-tombol-utama ts-tombol-besar" data-ks-nego-kirim>Kirim usulan</button></div></div>');
    var daftar = el.querySelector('[data-ks-poin-daftar]');
    el.addEventListener('click', function (e) {
      var b;
      if (e.target.closest('[data-ks-poin-tambah]')) { if (daftar.children.length < 8) daftar.insertAdjacentHTML('beforeend', barisNego(d.jenis)); return; }
      if ((b = e.target.closest('[data-ks-poin-hapus]'))) { if (daftar.children.length > 1) b.closest('[data-ks-poin]').remove(); return; }
      if (!(b = e.target.closest('[data-ks-nego-kirim]'))) return;
      var poin = Array.prototype.map.call(daftar.children, function (x) {
        return { topik: x.querySelector('[name=topik]').value, usulan: x.querySelector('[name=usulan]').value.trim(), alasan: x.querySelector('[name=alasan]').value.trim() };
      });
      if (poin.some(function (x) { return x.usulan.length < 2 || x.alasan.length < 5; })) return pesanDi(el, 'Isi usulan dan alasan di setiap poin.', true);
      b.disabled = true; pesanDi(el, 'Mengirim…');
      rpc('ks_nego', { p_id: id, p_poin: poin, p_pesan: el.querySelector('[name=pesan]').value.trim() || null })
        .then(function (x) { ST.data = x; tutup(); renderStaf(); window.alert('Usulan terkirim. Menunggu balasan Pembina.'); })
        .catch(function (er) { b.disabled = false; pesanDi(el, er.message, true); });
    });
  }
  function tarikNego(id, el) {
    if (!window.confirm('Tarik usulan negosiasi ini?')) return;
    rpc('ks_nego_tarik', { p_id: id }).then(function (x) { ST.data = x; tutup(); renderStaf(); })
      .catch(function (e) { pesanDi(el, e.message, true); });
  }
  function formBalasNego(d) {
    var s = d.syarat || {};
    return '<form class="ks-form ks-nego-balas" data-ks-nego-form onsubmit="return false"><p class="ks-langkah">Balas negosiasi</p>' +
      '<p class="ts-catatan-kecil">Untuk menerima atau menawar balik, ubah isinya di bawah. Nilai di dokumen lain (mis. gaji di Perjanjian Kerja Sama dan Kesepakatan Mukafa\'ah) tidak ikut berubah otomatis.</p>' +
      Object.keys(s).filter(function (k) { return FIELD[k] && k !== 'selesai'; }).map(function (k) {
        return '<label class="ks-label">' + esc(FIELD[k][0]) + '<input type="' + FIELD[k][1] + '" name="f_' + k + '" value="' + esc(s[k]) + '"></label>';
      }).join('') +
      '<label class="ks-label">Ketentuan tambahan yang disepakati (tercetak di dokumen)<textarea name="tambahan" rows="3">' + esc(s.tambahan || '') + '</textarea></label>' +
      '<label class="ks-label">Balasan untuk staf<textarea name="balasan" rows="2" maxlength="1000"></textarea></label>' +
      '<p class="ks-pesan" role="status"></p><div class="ks-aksi">' +
      '<button type="button" class="ts-tombol ts-tombol-kedua" data-ks-putus="tolak">Tolak usulan</button>' +
      '<button type="button" class="ts-tombol ts-tombol-kedua" data-ks-putus="tawar_balik">Tawar balik</button>' +
      '<button type="button" class="ts-tombol ts-tombol-utama ts-tombol-besar" data-ks-putus="terima">Terima usulan</button></div></form>';
  }
  function syaratBaru(f, d) {
    var s = d.syarat || {}, u = {};
    Array.prototype.forEach.call(f.querySelectorAll('[name^=f_]'), function (x) {
      var k = x.name.slice(2), v = x.type === 'number' ? (x.value === '' ? null : Number(x.value)) : x.value;
      if (String(v == null ? '' : v) !== String(s[k] == null ? '' : s[k])) u[k] = v;
    });
    var t = f.querySelector('[name=tambahan]').value.trim();
    if (t !== String(s.tambahan || '')) u.tambahan = t;
    var mulai = u.mulai || s.mulai;
    if (d.jenis === 'kontrak' && (u.mulai || u.lama_bulan)) u.selesai = tambahBulan(mulai, u.lama_bulan || s.lama_bulan);
    if (d.jenis === 'mukafaah' && s.status === 'trial' && (u.mulai || u.trial_bulan)) u.selesai = tambahBulan(mulai, u.trial_bulan || s.trial_bulan);
    return u;
  }
  function isiDokumen(d, sesi) {
    var s = d.syarat || {}, i = d.isian || {};
    var nama = i.nama_ktp || s.nama_lengkap || '…';
    var h = '<div class="ks-dok"><p class="ks-kop">MAHKOTA TAHFIZH ONLINE</p><h3 class="ks-judul-dok">' + esc(d.jenis === 'bonus' && baruDm(s) ? 'Ketentuan dan Bonus Deal Maker' : JENIS[d.jenis]) + '</h3>' +
      '<p>Pada tanggal ' + esc(tgl(d.dibuat_at)) + ', yang bertanda tangan di bawah ini:</p>' +
      '<ol class="ks-pihak"><li><b>Pihak Pertama</b>: ' + esc(PIHAK_PERTAMA) + '.</li>' +
      '<li><b>Pihak Kedua</b>: ' + esc(nama) + (i.nik ? ', NIK ' + esc(i.nik) : '') + ', sebagai ' + esc(s.posisi || 'Admin') + '.</li></ol>';
    if (d.jenis === 'kerja') {
      h += pasal('Pasal 1 · Tempat dan waktu kerja',
        '<p>Pihak Kedua bekerja dari rumah (WFH) mulai ' + esc(tgl(s.mulai)) + '. Jam kerja tetap (jam paten) yang disanggupi Pihak Kedua:</p>' +
        teksJamPaten(i.jam_paten, sesi) +
        '<p>Hari libur rutin: <b>' + esc((i.libur || []).map(function (x) { return HARI[x]; }).join(', ') || 'tidak ada') + '</b>.</p>');
      h += pasal('Pasal 2 · Kehadiran dan absen',
        '<p>Pihak Kedua wajib absen <b>Mulai sesi</b> dan <b>Selesai sesi</b> di dashboard admin untuk setiap sesi jam paten. Sesi jam paten yang tidak diabsen tercatat tidak hadir.</p>' +
        '<p>Bekerja di luar jam paten diperbolehkan dan tetap dicatat sistem sebagai <b>kerja tambahan</b>, <b>bukan lembur</b>, dan tidak menambah mukafa\'ah.</p>');
      h += pasal('Pasal 3 · Izin',
        '<p>Bila tidak bisa hadir di jam paten, Pihak Kedua wajib mengajukan izin melalui dashboard admin (menu Izin & koreksi absen) <b>sebelum sesi dimulai</b>, kecuali keadaan darurat yang dilaporkan secepatnya.</p>');
      h += pasal('Pasal 4 · Perubahan jam paten',
        '<p>Perubahan jam paten atau hari libur hanya berlaku setelah diajukan dan disetujui Pihak Pertama melalui kesepakatan baru.</p>');
      h += pasal('Pasal 5 · Kerahasiaan',
        '<p>Pihak Kedua menjaga kerahasiaan data peserta, data lead, dan data lembaga, serta tidak menggunakannya untuk kepentingan di luar Mahkota Tahfizh Online.</p>');
      if (i.alamat || i.wa) h += '<p class="ks-data">Alamat: ' + esc(i.alamat || '—') + '<br>WhatsApp: ' + esc(i.wa || '—') + '</p>';
    } else if (d.jenis === 'mukafaah') {
      if (s.status === 'trial') {
        h += pasal('Pasal 1 · Masa trial',
          '<p>Pihak Kedua menjalani masa trial paling lama <b>' + esc(s.trial_bulan || 3) + ' bulan</b>, terhitung ' + esc(tgl(s.mulai)) + ' sampai ' + esc(tgl(s.selesai)) + '.</p>');
        h += pasal('Pasal 2 · Mukafa\'ah selama trial',
          '<p>Selama masa trial Pihak Kedua menerima mukafa\'ah tetap <b>' + esc(rupiah(s.gaji)) + ' per bulan</b>' + (baruDm(s) ? ' ditambah <b>fee per closing</b> sesuai Ketentuan dan Bonus Deal Maker' : ' dan <b>tidak menerima bonus</b>') + '.</p>');
        h += pasal('Pasal 3 · Lulus trial', baruDm(s) ? '<p>Pihak Kedua lulus trial bila penilaian pada Ketentuan dan Bonus Deal Maker terpenuhi, lalu menandatangani perjanjian Deal Maker Tetap. Sejak itu mukafa\'ah pokok menjadi <b>' + esc(rupiah(s.gaji_setelah)) + ' per bulan</b> ditambah bonus.</p>' :
          '<p>Pihak Kedua dinyatakan lulus trial bila omzet closing yang ditanganinya mencapai <b>' + esc(rupiah(s.target_omzet)) + '</b> dalam satu bulan. Sejak lulus, mukafa\'ah pokok menjadi <b>' + esc(rupiah(s.gaji_setelah)) + ' per bulan</b> dan berlaku Kesepakatan Bonus.</p>' +
          '<p>Bila sampai akhir masa trial target belum tercapai, Pihak Pertama dapat mengakhiri atau meninjau ulang kerja sama.</p>');
      } else {
        h += pasal('Pasal 1 · Status', '<p>Pihak Kedua berstatus <b>karyawan tetap</b> terhitung ' + esc(tgl(s.mulai)) + '.</p>');
        h += pasal('Pasal 2 · Mukafa\'ah', '<p>Pihak Kedua menerima mukafa\'ah pokok <b>' + esc(rupiah(s.gaji)) + ' per bulan</b>.</p>');
      }
      h += pasal('Pasal ' + (s.status === 'trial' ? 4 : 3) + ' · Pembayaran',
        '<p>Mukafa\'ah dibayarkan setiap bulan' + (s.tanggal_bayar ? ' pada tanggal <b>' + esc(s.tanggal_bayar) + '</b>' : '') + ' ke rekening Pihak Kedua. Kerja tambahan di luar jam paten tidak dihitung lembur.</p>');
    } else if (d.jenis === 'bonus' && baruDm(s)) {
      h += teksDealMaker(s);
    } else if (d.jenis === 'bonus') {
      h += pasal('Pasal 1 · Syarat bonus',
        (s.trial ? '<p>Selama masa trial Pihak Kedua <b>tidak menerima bonus</b>. Bonus mulai berlaku setelah Pihak Kedua lulus trial.</p>' : '') +
        '<p>Pihak Kedua menerima bonus <b>' + esc(rupiah(s.bonus || 1500000)) + '</b> untuk setiap bulan omzet <b>peserta baru</b> yang ditanganinya mencapai <b>' + esc(rupiah(s.target_omzet)) + '</b>.</p>' +
        (d.status === 'berlaku' && !s.bonus_persen ? '' :
          '<p>Selain itu, Pihak Kedua menerima bonus tambahan sebesar <b>' + esc(s.bonus_persen || 1) + '%</b> dari total omzet bulan tersebut, yaitu omzet peserta baru ditambah omzet pendaftar ulang.</p>'));
      h += pasal('Pasal 2 · Perhitungan',
        '<p>Omzet dihitung dari closing yang tercatat lunas atas nama Pihak Kedua di sistem Mahkota Tahfizh Online pada bulan berjalan, dipisah menjadi omzet peserta baru dan omzet pendaftar ulang. Hanya omzet peserta baru yang dihitung untuk mengejar target; omzet pendaftar ulang ikut dihitung dalam dasar bonus.</p>' +
        (s.catatan ? '<p>' + esc(s.catatan) + '</p>' : ''));
      h += pasal('Pasal 3 · Pembayaran', '<p>Bonus dibayarkan bersama mukafa\'ah bulan berikutnya.</p>');
    } else if (d.jenis === 'pilihan') {
      h += teksPilihan(s, i);
    } else if (d.jenis === 'kontrak') {
      h += pasal('Pasal 1 · Masa kerja sama',
        '<p>Para pihak sepakat bekerja sama selama <b>' + esc(s.lama_bulan || 12) + ' bulan</b>, terhitung ' + esc(tgl(s.mulai)) + ' sampai ' + esc(tgl(s.selesai)) + ', dan dapat diperpanjang atas kesepakatan bersama.</p>');
      h += pasal('Pasal 2 · Posisi dan tugas',
        '<p>Pihak Kedua bekerja sebagai <b>' + esc(s.posisi || 'Admin') + '</b> dengan tugas sesuai daftar tugas di dashboard admin dan arahan Pihak Pertama.</p>');
      h += pasal('Pasal 3 · Mukafa\'ah', '<p>Mukafa\'ah diatur dalam Kesepakatan Mukafa\'ah tersendiri (' + esc(rupiah(s.gaji)) + ' per bulan, karyawan tetap).' + (baruDm(s) ? ' Bonus dibayar di luar gaji pokok dan diatur dalam <b>Ketentuan dan Bonus Deal Maker</b>, yang menjadi bagian dari perjanjian ini.' : '') + '</p>');
      h += pasal('Pasal 4 · Jam kerja', '<p>Jam kerja mengikuti jam paten pada Surat Kesepakatan Kerja.</p>');
      h += pasal('Pasal 5 · Berakhirnya kerja sama',
        '<p>Kerja sama berakhir pada akhir masa kerja sama, atau lebih awal atas kesepakatan para pihak dengan pemberitahuan paling lambat 14 hari sebelumnya, atau bila Pihak Kedua melanggar kesepakatan ini.</p>');
      h += pasal('Pasal 6 · Kerahasiaan', '<p>Pihak Kedua menjaga kerahasiaan data peserta, lead, dan lembaga selama dan sesudah masa kerja sama.</p>');
    }
    if (s.tambahan) h += pasal('Ketentuan tambahan (hasil negosiasi)', '<p style="white-space:pre-line">' + esc(s.tambahan) + '</p><p>Bila berbeda dengan pasal di atas, ketentuan tambahan ini yang berlaku.</p>');
    h += '<div class="ks-ttd"><div><span>Pihak Pertama</span>' + ttdPembina(d) + (d.owner_setuju_at ? '<b class="ks-ttd-ok">Disetujui ' + esc(tgl(d.owner_setuju_at)) + '</b>' : '<i>Belum disetujui</i>') + '<b>Abdul Aziez</b></div>' +
      '<div><span>Pihak Kedua</span><span class="ks-ttd-img" data-ks-ttd="' + esc(d.ttd_path || '') + '"></span>' + (d.staf_setuju_at ? '<small>Disetujui ' + esc(tgl(d.staf_setuju_at)) + '</small>' : '') + '<b>' + esc(nama) + '</b></div></div></div>';
    return h;
  }
  /* Tanda tangan Pembina disalin server ke dokumen saat "Setujui" ditekan. */
  function ttdPembina(d) {
    return d.owner_setuju_at && /^data:image\/png;base64,[A-Za-z0-9+\/]+=*$/.test(d.ttd_owner || '') ? '<span class="ks-ttd-img"><img alt="Tanda tangan Abdul Aziez" src="' + d.ttd_owner + '"></span>' : '';
  }
  /* Ketentuan Deal Maker versi 2 (30 Des 2026). Dokumen lama tanpa "versi" tetap memakai teks saat ditandatangani. */
  function baruDm(s) { return Number(s.versi) >= 2; }
  function ul(a) { return '<ul class="ks-ul">' + a.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; }
  function tabel(kepala, baris) {
    return '<table class="ks-tabel"><thead><tr>' + kepala.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' +
      baris.map(function (b) { return '<tr>' + b.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  var TAHAP = { magang: 'Magang', trial: 'Trial', tetap: 'Deal Maker Tetap' };
  function teksDealMaker(s) {
    return '<p>Pihak Kedua berada pada tahap <b>' + esc(TAHAP[s.tahap] || TAHAP.tetap) + '</b>. Ketentuan ini berlaku mulai ' + esc(tgl(s.mulai)) + '.</p>' +
      pasal('Pasal 1 · Jenjang', '<ol class="ks-ul"><li>Magang: maksimal 1 bulan.</li><li>Trial: maksimal 3 bulan.</li><li>Deal Maker Tetap: kontrak 1 tahun, dievaluasi berkala. Perpanjangan atas kesepakatan bersama.</li></ol>' +
        '<p>Setiap tahap wajib memiliki perjanjian tertulis yang disetujui sebelum tahap dimulai.</p>') +
      pasal('Pasal 2 · Target', ul(['Target minimum bulanan: omzet peserta baru <b>Rp17.000.000</b>.', 'Target individu (bonus maksimal tangga): <b>Rp25.000.000</b>.',
        'Target dihitung per individu, bukan target tim, dan direset setiap bulan. Satu bulan mengikuti periode gaji: tanggal 10 sampai tanggal 9 bulan berikutnya.'])) +
      pasal('Pasal 3 · Syarat naik tahap', ul(['Magang selesai bila omzet peserta baru mencapai Rp8.500.000, lalu wawancara dengan HRD dan founder. Setelah itu masuk Trial.',
        'Bila omzet mencapai Rp17.000.000 saat masih magang, langsung menjadi Deal Maker Tetap tanpa Trial.',
        'Trial lolos bila penilaian terpenuhi, lalu menandatangani Perjanjian Kerja Deal Maker Tetap.',
        'Penilaian: omzet peserta baru, konversi, kecepatan balasan, kepatuhan follow-up, dan skor kualitas chat.'])) +
      pasal('Pasal 4 · Kompensasi Magang dan Trial', tabel(['', 'Magang', 'Trial'], [['Gaji per bulan', 'Tidak ada', 'Rp1.000.000'], ['Fee closing Silver', 'Rp15.000', 'Rp15.000'], ['Fee closing Gold', 'Rp25.000', 'Rp20.000'], ['Fee closing Platinum', 'Rp35.000', 'Rp35.000']]) +
        '<p>Fee dihitung per closing peserta baru dan dibayar tanggal 10 bulan berikutnya.</p>') +
      pasal('Pasal 5 · Kompensasi Deal Maker Tetap', '<p>Gaji pokok <b>Rp2.000.000 per bulan</b>, diterima tetap. Bonus adalah komponen terpisah, dibayar di luar gaji pokok, dan dihitung dari omzet peserta baru yang di-closing secara individu dalam sebulan.</p>' +
        tabel(['Omzet peserta baru', 'Bonus'], [['Di bawah Rp17.000.000', 'Rp0'], ['Rp17.000.000 sampai di bawah Rp20.000.000', 'Rp1.500.000 + 15% dari kelebihan di atas Rp17.000.000'],
          ['Rp20.000.000 sampai di bawah Rp25.000.000', 'Rp2.500.000 + 15% dari kelebihan di atas Rp20.000.000'], ['Rp25.000.000 ke atas', 'Rp4.000.000 + 15% dari kelebihan di atas Rp25.000.000']]) +
        '<p>Contoh gaji pokok + bonus omzet peserta baru:</p>' +
        tabel(['Omzet', 'Total', 'Omzet', 'Total'], [['Rp10 juta', 'Rp2.000.000', 'Rp25 juta', 'Rp6.000.000'], ['Rp17 juta', 'Rp3.500.000', 'Rp30 juta', 'Rp6.750.000'], ['Rp19 juta', 'Rp3.800.000', 'Rp35 juta', 'Rp7.500.000'], ['Rp20 juta', 'Rp4.500.000', 'Rp40 juta', 'Rp8.250.000'], ['Rp23 juta', 'Rp4.950.000', '', '']])) +
      pasal('Pasal 6 · Bonus daftar ulang 1%', '<p>Selain bonus di Pasal 5, Deal Maker Tetap menerima <b>1% dari omzet daftar ulang</b> peserta yang pertama kali di-closing olehnya, setiap kali peserta itu membayar daftar ulang pada bulan berikutnya. Omzet daftar ulang tidak dihitung untuk mengejar target.</p>') +
      pasal('Pasal 7 · Aturan perhitungan', '<ol class="ks-ul">' + ['Peserta baru adalah peserta yang belum pernah terdaftar di MTO dalam 6 bulan terakhir.', 'Pendaftar ulang dan peserta aktif tidak dihitung sebagai omzet peserta baru.', 'Omzet dihitung dari pembayaran yang sudah masuk.',
        'Bonus dan komisi batal bila peserta refund atau berhenti dalam 30 hari. Garansi 7 hari tidak dihitung sebagai closing.', 'Closing dihitung dari data Leads MTO.', 'Gaji dan bonus dibayar setiap tanggal 10.', 'Rasio biaya SDM dijaga maksimal 20% dari total omzet MTO.'].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>') +
      pasal('Pasal 8 · Tugas dan kewajiban', ul(['Memantau WhatsApp pagi, siang, sore, dan malam.', 'Membalas lead baru maksimal 5 menit.', 'Menjalankan tangga follow-up H+0, H+1, H+3, H+7, H+14.', 'Closing sesuai SOP Sales dan Closing (transfer dahulu, baru isi formulir).',
        'Mencatat leads dan closing di Leads MTO.', 'Mengunggah transkrip chat setiap shift dan mengisi logbook transkrip.', 'Latihan kuis simulasi dan mencatat nilainya.', 'Membaca SOP dan KPI setiap hari.', 'Menyediakan minimal 1 jam per hari untuk inovasi yang didelegasikan.',
        'Batas kerja harian pukul 21.00 sampai 21.30. Lembur dihitung hanya bila diminta manajemen.', 'Izin wajib menyebut tanggal dan jam mulai serta selesai.', 'Dilarang bertransaksi keuangan langsung dengan peserta. Semua melalui admin.', 'Menjaga kerahasiaan data peserta, nomor WhatsApp bisnis, dan informasi bisnis.'])) +
      pasal('Pasal 9 · Penutup', '<p>Ketentuan ini menggantikan Kesepakatan Bonus sebelumnya. Bila berbeda dengan Kesepakatan Mukafa\'ah yang sudah ditandatangani, ketentuan ini yang berlaku.</p>' + (s.catatan ? '<p>' + esc(s.catatan) + '</p>' : ''));
  }
  /* Pembaruan akad: beberapa opsi, staf memilih satu. */
  function teksPilihan(s, i) {
    var dipilih = i.opsi ? String(i.opsi) : '';
    var h = s.pengantar ? '<p>' + esc(s.pengantar) + '</p>' : '';
    (s.opsi || []).forEach(function (o) {
      var on = dipilih && String(o.id) === dipilih;
      if (dipilih && !on) return;
      h += '<div class="ks-opsi' + (on ? ' ks-opsi-dipilih' : '') + '"><h4>' + esc(o.judul) + ' · Mukafa\'ah ' + esc(rupiah(o.mukafaah)) + ' per bulan' + (o.tanggal_bayar ? ', disalurkan setiap tanggal ' + esc(o.tanggal_bayar) : '') + (on && (s.opsi || []).length > 1 ? ' <span class="ks-opsi-tanda">Dipilih</span>' : '') + '</h4>' +
        (o.ringkas ? '<p>' + esc(o.ringkas) + '</p>' : '') +
        ((o.tugas || []).length ? '<p><b>Jobdesk:</b></p><ol class="ks-ul">' + o.tugas.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' : '') +
        ((o.ketentuan || []).length ? '<p><b>Ketentuan:</b></p><ul class="ks-ul">' + o.ketentuan.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
    });
    if (s.catatan && !dipilih) h += '<p class="ks-data">' + esc(s.catatan) + '</p>';
    if (i.catatan_staf) h += '<p class="ks-data">Catatan dari Pihak Kedua: ' + esc(i.catatan_staf) + '</p>';
    if (s.penutup) h += '<p>' + esc(s.penutup) + '</p>';
    return h;
  }
  function formPilihan(d) {
    var i = d.isian || {}, s = d.syarat || {};
    var satu = (s.opsi || []).length === 1;
    return '<div class="ks-form" data-ks-form-pilihan><p class="ks-langkah">' + (satu ? 'Akad yang ditawarkan' : 'Pilih salah satu opsi') + '</p>' +
      (s.opsi || []).map(function (o) {
        return '<label class="ks-pilih-opsi"><input type="radio" name="opsi" value="' + esc(o.id) + '"' + (satu || String(i.opsi || '') === String(o.id) ? ' checked' : '') + '>' +
          '<span><b>' + esc(o.judul) + ' · ' + esc(rupiah(o.mukafaah)) + '/bulan' + (o.tanggal_bayar ? ', disalurkan tiap tanggal ' + esc(o.tanggal_bayar) : '') + '</b><small>' + esc(o.ringkas || '') + '</small></span></label>';
      }).join('') +
      '<label class="ks-label">Catatan atau pertanyaan untuk Pembina (boleh dikosongkan)<textarea name="catatan_staf" rows="2">' + esc(i.catatan_staf || '') + '</textarea></label></div>';
  }
  var TTD_CACHE = {};
  function muatTtd(akar) {
    var el = akar.querySelectorAll('[data-ks-ttd]');
    Array.prototype.forEach.call(el, function (x) {
      var p = x.getAttribute('data-ks-ttd');
      if (!p) { x.innerHTML = '<i>Belum ada tanda tangan</i>'; return; }
      sb().storage.from('kesepakatan').createSignedUrl(p, 3600).then(function (r) {
        if (!(r.data && r.data.signedUrl)) return;
        var url = r.data.signedUrl;
        function apaAdanya() { x.innerHTML = '<img alt="Tanda tangan" src="' + esc(url) + '">'; }
        if (!/\.jpe?g$/i.test(p) || !window.MTO_TTD) return apaAdanya();
        /* tanda tangan lama berupa foto JPEG berlatar putih: diolah di browser agar transparan (file asli tidak diubah) */
        if (!TTD_CACHE[p]) TTD_CACHE[p] = fetch(url).then(function (res) { if (!res.ok) throw new Error('x'); return res.blob(); }).then(function (b) { return window.MTO_TTD.dariBlob(b, 50); });
        TTD_CACHE[p].then(function (u) { x.innerHTML = '<img alt="Tanda tangan" src="' + u + '">'; }).catch(function () { delete TTD_CACHE[p]; apaAdanya(); });
      });
    });
  }

  /* ---------- Lembar (modal) ---------- */
  function lembar(judul, isi) {
    tutup();
    var el = document.createElement('div');
    el.className = 'ks-lapis'; el.id = 'ksLembar';
    el.innerHTML = '<div class="ks-lembar" role="dialog" aria-modal="true" aria-label="' + esc(judul) + '"><div class="ks-lembar-kepala"><b>' + esc(judul) + '</b>' +
      '<button type="button" class="ks-tutup" data-ks-tutup aria-label="Tutup">✕</button></div><div class="ks-lembar-isi">' +
      (lihatSebagai() ? '<div class="ts-lihat-banner" role="note"><b>Mode lihat</b><span>Tampilan ini sama dengan yang dilihat admin. Isian dan tombol tidak bisa dipakai.</span></div>' : '') + isi + '</div></div>';
    document.body.appendChild(el);
    document.documentElement.classList.add('ks-terkunci');
    el.addEventListener('click', function (e) { if (e.target === el || e.target.closest('[data-ks-tutup]')) tutup(); });
    muatTtd(el);
    return el;
  }
  function tutup() { var el = $('ksLembar'); if (el) el.remove(); document.documentElement.classList.remove('ks-terkunci'); }
  function pesanDi(el, teks, buruk) { var p = el.querySelector('.ks-pesan'); if (p) { p.textContent = teks; p.className = 'ks-pesan' + (buruk ? ' ks-pesan-buruk' : ''); } }

  /* Unggah PNG transparan hasil olahan. Foto asli tidak pernah dikirim atau disimpan. */
  function unggahTtd(blob) {
    var me = String((window.MTO_ADMIN.user && window.MTO_ADMIN.user.email) || (ST.data && ST.data.staf.email) || '').toLowerCase();
    var path = me + '/ttd-' + Date.now() + '.png';
    return sb().storage.from('kesepakatan').upload(path, blob, { contentType: 'image/png', upsert: false }).then(function (r) {
      if (r.error) throw new Error('Unggah tanda tangan gagal: ' + r.error.message);
      return path;
    });
  }
  /* Pilih foto -> olah -> pratinjau + penggeser tebal/tipis. Hasil disimpan di el._ttd. */
  function pasangOlahTtd(el, input) {
    var file = input.files && input.files[0]; if (!file) return;
    var wadah = el.querySelector('.ks-ttd-olah');
    if (!wadah) {
      wadah = document.createElement('div'); wadah.className = 'ks-ttd-olah';
      var tepat = input.closest('.ks-unggah') || input; tepat.parentNode.insertBefore(wadah, tepat.nextSibling);
    }
    wadah.innerHTML = '<p class="ts-catatan-kecil">Memproses foto…</p>';
    el._ttd = null;
    if (!window.MTO_TTD) { wadah.innerHTML = '<p class="ks-pesan ks-pesan-buruk">Pengolah tanda tangan belum termuat. Muat ulang halaman.</p>'; return; }
    window.MTO_TTD.siapkan(file).then(function (st) {
      wadah.innerHTML = '<div class="ks-ttd-pv"><img alt="Pratinjau tanda tangan"></div>' +
        '<div class="ks-ttd-surat"><img alt=""><i></i><small>Begini tampilnya di surat</small></div>' +
        '<label class="ks-geser"><span>Tipis</span><input type="range" min="0" max="100" value="50" aria-label="Ketebalan tanda tangan"><span>Tebal</span></label>' +
        '<p class="ts-catatan-kecil" data-ttd-info>Latar putih dihapus otomatis. Geser bila ada goresan yang hilang atau kotoran yang ikut. Salah foto? Pilih foto lagi.</p>';
      var geser = wadah.querySelector('input[type=range]'), imgs = wadah.querySelectorAll('img'), info = wadah.querySelector('[data-ttd-info]'), tunda = null;
      function olah() {
        try {
          var h = window.MTO_TTD.hasil(st, Number(geser.value));
          imgs[0].src = h.url; imgs[1].src = h.url;
          var kotak = el.querySelector('.ks-pratinjau-ttd'); if (kotak) kotak.innerHTML = '<img alt="Tanda tangan" src="' + h.url + '">';
          el._ttd = { canvas: h.canvas }; info.classList.remove('ks-pesan-buruk');
        } catch (e) { el._ttd = null; info.textContent = e.message; info.classList.add('ks-pesan-buruk'); }
      }
      geser.addEventListener('input', function () { clearTimeout(tunda); tunda = setTimeout(olah, 60); });
      olah();
    }).catch(function (e) { wadah.innerHTML = '<p class="ks-pesan ks-pesan-buruk"></p>'; wadah.firstChild.textContent = e.message; });
  }
  function blobTtd(el) { return el._ttd ? window.MTO_TTD.blob(el._ttd.canvas) : Promise.reject(new Error('Tanda tangan belum terbaca. Pilih foto lagi atau geser ketebalannya.')); }

  /* ---------- Staf ---------- */
  function menunggu() { return ((ST.data && ST.data.dokumen) || []).filter(function (d) { return d.status === 'ditawarkan' && !negoMenunggu(d); }); }
  var IKON_DOK = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>';
  var IKON_CEK = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  var IKON_JAM = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var LABEL_DOK = { ditawarkan: 'Belum diisi', diisi: 'Sudah diisi · menunggu Pembina', berlaku: 'Berlaku', ditolak: 'Ditolak' };
  var KELAS_DOK = { ditawarkan: 'belum', diisi: 'tunggu', berlaku: 'ok', ditolak: 'tolak' };
  function pilDok(st) { return '<span class="ks-pil ks-pil-' + (KELAS_DOK[st] || 'belum') + '">' + esc(LABEL_DOK[st] || st) + '</span>'; }
  /* Kartu utama di atas halaman: tiga keadaan (belum diisi, menunggu Pembina, berlaku) */
  function kartuUtama(dok) {
    var nego = dok.filter(negoMenunggu);
    var perlu = dok.filter(function (x) { return x.status === 'ditawarkan' && !negoMenunggu(x); });
    var tunggu = dok.filter(function (x) { return x.status === 'diisi'; });
    var jadi = dok.filter(function (x) { return x.status === 'berlaku'; });
    var total = dok.length, selesai = tunggu.length + jadi.length;
    var kelas, ikon, judul, sub, tombol, id;
    if (perlu.length) {
      var revisi = perlu.filter(function (x) { return x.catatan_owner; })[0];
      kelas = 'ks-hero-perlu'; ikon = IKON_DOK; id = perlu[0].id;
      judul = 'Isi kontrak kerja sama';
      sub = perlu.length === 1 ? JENIS[perlu[0].jenis] + ': baca isinya, lengkapi, lalu setujui. Siapkan nomor KTP dan foto tanda tangan di kertas putih.'
        : perlu.length + ' dokumen belum diisi. Siapkan nomor KTP dan foto tanda tangan.';
      if (revisi) sub = 'Catatan Pembina: ' + revisi.catatan_owner;
      tombol = perlu[0].jenis === 'kerja' ? 'Isi formulir sekarang' : (perlu[0].jenis === 'pilihan' && ((perlu[0].syarat || {}).opsi || []).length > 1 ? 'Pilih dan setujui' : 'Baca dan setujui');
    } else if (nego.length) {
      kelas = 'ks-hero-tunggu'; ikon = IKON_JAM; id = nego[0].id;
      judul = 'Usulan negosiasi terkirim';
      sub = nego.length + ' dokumen menunggu balasan Pembina.';
      tombol = 'Lihat usulan';
    } else if (tunggu.length) {
      var terakhir = tunggu.map(function (x) { return x.staf_setuju_at || x.diubah_at; }).sort().pop();
      kelas = 'ks-hero-tunggu'; ikon = IKON_JAM; id = tunggu[0].id;
      judul = 'Formulir sudah Anda isi';
      sub = 'Terkirim ' + tgl(terakhir) + '. Sekarang menunggu persetujuan Pembina. Isinya tetap bisa Anda lihat kapan saja.';
      tombol = 'Lihat isian Anda';
    } else {
      kelas = 'ks-hero-ok'; ikon = IKON_CEK; id = jadi[0] && jadi[0].id;
      judul = dok.length > 1 ? 'Kesepakatan kerja Anda berlaku' : JENIS[dok[0].jenis] + ' berlaku';
      var tb = jadi.map(function (x) { return x.owner_setuju_at; }).filter(Boolean).sort().pop();
      sub = 'Sudah ditandatangani kedua pihak' + (tb ? ' dan disetujui Pembina pada ' + tgl(tb) : '') + '. Bisa dilihat dan dicetak kapan saja.';
      tombol = 'Lihat dokumen';
    }
    var persen = total ? Math.round(selesai * 100 / total) : 0;
    return '<section class="ks-hero ' + kelas + '" aria-label="Kontrak kerja sama">' +
      '<div class="ks-hero-ikon" aria-hidden="true">' + ikon + '</div>' +
      '<div class="ks-hero-isi"><h2 class="ks-hero-judul">' + esc(judul) + '</h2><p class="ks-hero-sub">' + esc(sub) + '</p>' +
      (total > 1 ? '<div class="ks-hero-progres" role="img" aria-label="' + selesai + ' dari ' + total + ' dokumen sudah diisi"><i style="width:' + persen + '%"></i></div><small class="ks-hero-hitung">' + selesai + ' dari ' + total + ' dokumen sudah diisi</small>' : '') + '</div>' +
      (id ? '<button type="button" class="ks-hero-tombol" data-ks-buka="' + id + '">' + esc(tombol) + '</button>' : '') + '</section>';
  }
  function renderStaf() {
    var w = $('ksWadah'); if (!w) return;
    var d = ST.data;
    renderStrip();
    if (!d || !d.dokumen || !d.dokumen.length) { w.innerHTML = ''; return; }
    var dok = d.dokumen;
    var daftar = dok.length ? '<ul class="ks-daftar ks-daftar-apple">' + dok.map(function (x) {
      var ng = negoMenunggu(x);
      var aksi = x.status === 'ditawarkan' && !ng ? (x.jenis === 'kerja' ? 'Isi formulir' : x.jenis === 'pilihan' && ((x.syarat || {}).opsi || []).length > 1 ? 'Pilih dan setujui' : 'Baca dan setujui') : 'Lihat';
      var bisaNego = x.status === 'ditawarkan' && !ng;
      var balas = (x.nego || []).length && !ng && x.status === 'ditawarkan' ? (x.nego[x.nego.length - 1]) : null;
      var tglInfo = x.status === 'ditawarkan' ? 'Ditawarkan ' + tgl(x.dibuat_at) : (x.status === 'berlaku' ? 'Disetujui ' + tgl(x.owner_setuju_at || x.diubah_at) : 'Dikirim ' + tgl(x.staf_setuju_at || x.diubah_at));
      return '<li><div class="ks-baris-teks"><b>' + esc(JENIS[x.jenis]) + '</b><small>' + esc(tglInfo) + '</small>' +
        (x.catatan_owner && x.status === 'ditawarkan' ? '<small class="ks-revisi">Catatan Pembina: ' + esc(x.catatan_owner) + '</small>' : '') + (balas ? '<small class="ks-revisi">Negosiasi sudah dibalas Pembina</small>' : '') + '</div>' + (ng ? '<span class="ks-pil ks-pil-tunggu">Negosiasi · menunggu Pembina</span>' : pilDok(x.status)) +
        '<span class="ks-baris-aksi">' + (bisaNego ? '<button type="button" class="ks-baris-tombol" data-ks-nego="' + x.id + '">Negosiasi</button>' : '') +
        '<button type="button" class="ks-baris-tombol' + (bisaNego ? ' ks-baris-utama' : '') + '" data-ks-buka="' + x.id + '">' + aksi + '</button></span></li>';
    }).join('') + '</ul>' : '';
    w.innerHTML = kartuUtama(dok) + daftar;
  }
  function renderStrip() {
    var el = $('ksStrip');
    var n = menunggu().length;
    if ($('ksHost')) { if (el) el.hidden = true; return; }   // di panel HRD kartu utama sudah di paling atas
    if (!el) {
      var main = $('konten'); if (!main || !n) return;
      el = document.createElement('div'); el.id = 'ksStrip'; el.className = 'ks-strip';
      /* Di bawah kepala halaman (dan banner "Sedang melihat sebagai"), sebelum strip absen */
      var setelah = $('admKerangka');
      main.insertBefore(el, setelah && setelah.parentNode === main ? setelah : main.firstChild);
    }
    if (!n || (location.hash || '') === '#tugas') { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = '<a class="ks-strip-baris" href="#tugas"><span class="ks-strip-ikon" aria-hidden="true">' + IKON_DOK + '</span>' +
      '<span class="ks-strip-teks"><b>Isi kontrak kerja sama</b><small>' + n + ' dokumen belum diisi</small></span>' +
      '<span class="ks-strip-aksi">Isi</span></a>';
  }
  function bukaStaf(id, ubah) {
    var d = (ST.data.dokumen || []).filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var sesi = ST.data.sesi || [];
    var ng = negoMenunggu(d);
    var bisa = (d.status === 'ditawarkan' && !ng) || (d.status === 'diisi' && !!ubah);
    var h = '';
    h += riwayatNego(d);
    if (d.jenis === 'kerja' && bisa) h += formKerja(d, sesi);
    h += '<details class="ks-baca"' + (d.jenis === 'kerja' && bisa ? '' : ' open') + '><summary>' + (d.jenis === 'kerja' && bisa ? 'Pratinjau surat' : 'Isi kesepakatan') + '</summary>' + isiDokumen(d.jenis === 'pilihan' && bisa ? Object.assign({}, d, { isian: {} }) : d, sesi) + '</details>';
    if (d.jenis === 'pilihan' && bisa) h += formPilihan(d);
    if (bisa) {
      var ada = ST.data.ttd_path;
      h += '<div class="ks-form ks-setuju">' +
        (d.jenis !== 'kerja' ? '<label class="ks-label">Foto tanda tangan di kertas putih</label>' + (ada ? '<label class="ks-cek"><input type="checkbox" name="pakai_lama" checked> Pakai tanda tangan yang sudah saya unggah</label>' : '') : '') +
        '<input type="file" accept="image/*" capture="environment" name="ttd" class="ks-file"' + (d.jenis === 'kerja' ? ' hidden' : '') + '>' +
        '<label class="ks-cek ks-cek-utama"><input type="checkbox" name="setuju"> Saya sudah membaca dan menyetujui isi ' + esc(JENIS[d.jenis]) + ' ini.</label>' +
        '<p class="ks-pesan" role="status"></p>' +
        '<div class="ks-aksi"><button type="button" class="ts-tombol ts-tombol-kedua" data-ks-tolak="' + d.id + '">Tolak</button>' +
        (d.status === 'ditawarkan' ? '<button type="button" class="ts-tombol ts-tombol-kedua" data-ks-nego="' + d.id + '">Negosiasi</button>' : '') +
        '<button type="button" class="ts-tombol ts-tombol-utama ts-tombol-besar" data-ks-kirim="' + d.id + '">Setujui & kirim</button></div></div>';
    } else {
      h += '<p class="ks-pesan" role="status"></p><div class="ks-aksi">' + (ng ? '<button type="button" class="ts-tombol ts-tombol-kedua" data-ks-nego-tarik="' + d.id + '">Tarik usulan</button>' : '') + (d.status === 'diisi' && !lihatSebagai() ? '<button type="button" class="ts-tombol ts-tombol-kedua" data-ks-ubah="' + d.id + '">Ubah isian</button>' : '') + '<button type="button" class="ts-tombol ts-tombol-kedua" data-ks-cetak>Cetak / simpan PDF</button></div>';
    }
    var el = lembar(JENIS[d.jenis], h);
    el.addEventListener('click', function (e) {
      var b;
      if ((b = e.target.closest('[data-ks-kirim]'))) return kirimStaf(d, el, b);
      if ((b = e.target.closest('[data-ks-tolak]'))) return tolakStaf(d, el);
      if (e.target.closest('[data-ks-nego]')) return bukaNego(d.id);
      if (e.target.closest('[data-ks-nego-tarik]')) return tarikNego(d.id, el);
      if ((b = e.target.closest('[data-ks-ubah]'))) return bukaStaf(d.id, true);
      if (e.target.closest('[data-ks-cetak]')) return window.print();
    });
    el.addEventListener('change', function (e) {
      if ((e.target.name === 'ttd_kerja' || e.target.name === 'ttd') && e.target.files[0]) pasangOlahTtd(el, e.target);
    });
  }
  function formKerja(d, sesi) {
    var i = d.isian || {}, s = d.syarat || {}, jp = i.jam_paten || {}, libur = i.libur || [];
    var grid = '<div class="ks-grid-wrap"><table class="ks-grid"><thead><tr><th></th>' + sesi.map(function (x) {
      return '<th>' + esc(x.nama) + '<small>' + esc(x.mulai.replace(':', '.')) + '–' + esc(x.selesai.replace(':', '.')) + '</small></th>';
    }).join('') + '</tr></thead><tbody>';
    for (var h = 1; h <= 7; h++) {
      grid += '<tr><th>' + HARI[h] + '</th>' + sesi.map(function (x) {
        var on = (jp[h] || []).indexOf(x.no) >= 0;
        return '<td><label class="ks-sel"><input type="checkbox" name="jp" value="' + h + ':' + x.no + '"' + (on ? ' checked' : '') + ' aria-label="' + HARI[h] + ' ' + esc(x.nama) + '"><span></span></label></td>';
      }).join('') + '</tr>';
    }
    grid += '</tbody></table></div>';
    return '<form class="ks-form" data-ks-form-kerja onsubmit="return false">' +
      '<p class="ks-langkah">1 · Data diri</p>' +
      '<label class="ks-label">Nama lengkap sesuai KTP<input type="text" name="nama_ktp" value="' + esc(i.nama_ktp || s.nama_lengkap || '') + '" autocomplete="name" required></label>' +
      '<label class="ks-label">Nomor KTP (NIK, 16 angka)<input type="text" name="nik" inputmode="numeric" maxlength="20" value="' + esc(i.nik || '') + '" required></label>' +
      '<label class="ks-label">Alamat sesuai KTP<textarea name="alamat" rows="2" required>' + esc(i.alamat || '') + '</textarea></label>' +
      '<label class="ks-label">Nomor WhatsApp<input type="tel" name="wa" inputmode="tel" value="' + esc(i.wa || '') + '" required></label>' +
      '<p class="ks-langkah">2 · Jam paten</p><p class="ts-catatan-kecil">Centang sesi yang Anda sanggupi setiap minggu. Di jam paten Anda wajib hadir; bila berhalangan wajib izin sebelum sesi dimulai. Di luar jam paten boleh bekerja, tercatat sebagai kerja tambahan (bukan lembur).</p>' + grid +
      '<p class="ks-langkah">3 · Hari libur rutin</p><div class="ks-libur">' + [1, 2, 3, 4, 5, 6, 7].map(function (x) {
        return '<label class="ks-pil"><input type="checkbox" name="libur" value="' + x + '"' + (libur.indexOf(x) >= 0 ? ' checked' : '') + '><span>' + HARI[x] + '</span></label>';
      }).join('') + '</div>' +
      '<p class="ks-langkah">4 · Foto tanda tangan</p><p class="ts-catatan-kecil">Tanda tangan di kertas putih polos dengan pulpen hitam, lalu foto dari atas dengan cahaya terang.</p>' +
      '<label class="ks-unggah"><input type="file" accept="image/*" capture="environment" name="ttd_kerja"><span class="ks-pratinjau-ttd">' + (d.ttd_path ? '<span data-ks-ttd="' + esc(d.ttd_path) + '"></span>' : '<b>Ambil / pilih foto</b>') + '</span></label>' +
      '</form>';
  }
  function kirimStaf(d, el, tombol) {
    if (ST.sibuk) return;
    var setuju = el.querySelector('[name=setuju]');
    if (!setuju || !setuju.checked) return pesanDi(el, 'Centang pernyataan setuju terlebih dahulu.', true);
    var isian = { setuju: true }, file = null, pakaiLama = el.querySelector('[name=pakai_lama]');
    if (d.jenis === 'kerja') {
      var f = el.querySelector('[data-ks-form-kerja]');
      isian.nama_ktp = f.nama_ktp.value.trim(); isian.nik = f.nik.value.replace(/\D/g, ''); isian.alamat = f.alamat.value.trim(); isian.wa = f.wa.value.trim();
      var jp = {};
      Array.prototype.forEach.call(f.querySelectorAll('[name=jp]:checked'), function (c) { var p = c.value.split(':'); (jp[p[0]] = jp[p[0]] || []).push(Number(p[1])); });
      isian.jam_paten = jp;
      isian.libur = Array.prototype.map.call(f.querySelectorAll('[name=libur]:checked'), function (c) { return Number(c.value); });
      if (isian.nik.length !== 16) return pesanDi(el, 'Nomor KTP harus 16 angka.', true);
      if (!Object.keys(jp).length) return pesanDi(el, 'Pilih jam paten minimal satu sesi.', true);
      file = f.ttd_kerja.files[0] || null;
      if (!file && !d.ttd_path) return pesanDi(el, 'Unggah foto tanda tangan Anda.', true);
    } else {
      if (d.jenis === 'pilihan') {
        var op = el.querySelector('[name=opsi]:checked');
        if (!op) return pesanDi(el, 'Pilih salah satu opsi terlebih dahulu.', true);
        isian.opsi = op.value;
        var cs = el.querySelector('[name=catatan_staf]');
        if (cs && cs.value.trim()) isian.catatan_staf = cs.value.trim();
      }
      var inp = el.querySelector('[name=ttd]');
      file = inp && inp.files[0];
      if (!file && !(pakaiLama && pakaiLama.checked && ST.data.ttd_path)) {
        if (inp) inp.hidden = false;
        return pesanDi(el, 'Unggah foto tanda tangan Anda.', true);
      }
    }
    ST.sibuk = true; tombol.disabled = true; tombol.textContent = 'Mengirim…'; pesanDi(el, '');
    var jalan = file ? blobTtd(el).then(unggahTtd) : Promise.resolve(d.ttd_path || ST.data.ttd_path);
    jalan.then(function (path) { return rpc('ks_isi', { p_id: d.id, p_isian: isian, p_ttd_path: path }); })
      .then(function (x) { ST.data = x; tutup(); renderStaf(); window.alert(JENIS[d.jenis] + ' terkirim. Menunggu persetujuan Pembina.'); })
      .catch(function (e) { pesanDi(el, e.message, true); tombol.disabled = false; tombol.textContent = 'Setujui & kirim'; })
      .then(function () { ST.sibuk = false; });
  }
  function tolakStaf(d, el) {
    var alasan = window.prompt('Alasan menolak ' + JENIS[d.jenis] + ':');
    if (!alasan) return;
    rpc('ks_tolak', { p_id: d.id, p_alasan: alasan }).then(function (x) { ST.data = x; tutup(); renderStaf(); })
      .catch(function (e) { pesanDi(el, e.message, true); });
  }

  /* ---------- Owner ---------- */
  function templat(jenis, s, varian) {
    var nama = NAMA_LENGKAP[s.email] || s.nama, posisi = POSISI[s.peran] || 'Admin';
    if (jenis === 'kerja') return { nama_lengkap: nama, posisi: posisi, mulai: varian === 'trial' ? '2026-12-10' : hariIni() };
    if (jenis === 'mukafaah' && varian === 'trial') return Object.assign({ nama_lengkap: nama, posisi: posisi, status: 'trial', gaji: 1000000, mulai: '2026-12-10', trial_bulan: 3, selesai: tambahBulan('2026-12-10', 3), gaji_setelah: 2000000, tanggal_bayar: '' }, s.peran === 'dealmaker' ? { tanggal_bayar: '10', versi: 2 } : { target_omzet: 17000000 });
    if (jenis === 'mukafaah') return { nama_lengkap: nama, posisi: posisi, status: 'tetap', gaji: 2000000, mulai: hariIni(), tanggal_bayar: '' };
    if (jenis === 'bonus') return { nama_lengkap: nama, posisi: posisi, mulai: hariIni(), catatan: '', tahap: varian, versi: 2 };
    if (jenis === 'kontrak') { var m = hariIni(); return { nama_lengkap: nama, posisi: posisi, mulai: m, lama_bulan: 12, selesai: tambahBulan(m, 12), gaji: 2000000, versi: s.peran === 'dealmaker' ? 2 : 1 }; }
    return {};
  }
  var FIELD = {
    nama_lengkap: ['Nama lengkap', 'text'], posisi: ['Posisi', 'text'], mulai: ['Tanggal mulai', 'date'],
    gaji: ["Mukafa'ah per bulan (Rp)", 'number'], trial_bulan: ['Lama trial (bulan)', 'number'], selesai: ['Tanggal selesai', 'date'],
    target_omzet: ['Target omzet closing per bulan (Rp)', 'number'], gaji_setelah: ["Mukafa'ah pokok setelah lulus trial (Rp)", 'number'],
    bonus_target: ['Bonus saat target tercapai (Rp)', 'number'], bonus: ['Bonus per bulan target tercapai (Rp)', 'number'], bonus_persen: ['Bonus tambahan (% dari omzet baru + daftar ulang)', 'number'],
    tanggal_bayar: ['Tanggal pembayaran tiap bulan (mis. 1 atau 25)', 'text'], lama_bulan: ['Lama kerja sama (bulan)', 'number'], catatan: ['Catatan tambahan', 'text']
  };
  function renderOwner() {
    var w = $('ksWadah'); if (!w) return;
    var d = ST.owner;
    if (!d) { w.innerHTML = ''; return; }
    w.innerHTML = '<section class="bd-kartu ks-kartu" aria-labelledby="ksJudulOwner"><div class="ts-blok-kepala"><h2 class="bd-judul" id="ksJudulOwner">Kesepakatan staf</h2></div>' +
      '<p class="ts-catatan-kecil">Tawarkan kesepakatan, staf mengisi dan menyetujui dari akunnya, lalu Bapak setujui. Jam paten dari Surat Kesepakatan Kerja otomatis dipakai absen per sesi.</p>' +
      d.staf.map(function (s) {
        var dok = s.dokumen || [];
        var perlu = dok.filter(function (x) { return x.status === 'diisi' || negoMenunggu(x); }).length;
        return '<div class="ks-orang"><div class="ks-orang-kepala"><b>' + esc(NAMA_LENGKAP[s.email] || s.nama) + '</b><span>' + esc(POSISI[s.peran] || 'Staf') + '</span>' +
          (perlu ? '<span class="ts-chip ts-chip-jalan">' + perlu + ' menunggu Bapak</span>' : '') + '</div>' +
          (dok.length ? '<ul class="ks-daftar">' + dok.map(function (x) {
            return '<li><div><b>' + esc(JENIS[x.jenis]) + '</b>' + (negoMenunggu(x) ? '<span class="ts-chip ts-chip-jalan">Minta negosiasi</span>' : chip(x.status)) + (x.alasan_tolak ? '<small class="ks-revisi">Alasan: ' + esc(x.alasan_tolak) + '</small>' : '') + '</div>' +
              '<button type="button" class="ts-tombol ' + (x.status === 'diisi' || negoMenunggu(x) ? 'ts-tombol-utama' : 'ts-tombol-kedua') + '" data-ks-lihat="' + x.id + '" data-ks-email="' + esc(s.email) + '">' + (x.status === 'diisi' || negoMenunggu(x) ? 'Periksa' : 'Lihat') + '</button></li>';
          }).join('') + '</ul>' : '<p class="ts-catatan-kecil">Belum ada kesepakatan.</p>') +
          '<button type="button" class="ts-tautan ts-tautan-tombol" data-ks-tawar="' + esc(s.email) + '">+ Tawarkan kesepakatan</button></div>';
      }).join('') + '</section>';
  }
  function cariStaf(email) { return (ST.owner.staf || []).filter(function (s) { return s.email === email; })[0]; }
  function bukaTawar(email) {
    var s = cariStaf(email);
    var h = '<form class="ks-form" data-ks-tawar-form onsubmit="return false"><p class="ks-langkah">Untuk ' + esc(NAMA_LENGKAP[s.email] || s.nama) + '</p>' +
      '<label class="ks-label">Jenis kesepakatan<select name="pilih">' +
      '<option value="kerja|">Surat Kesepakatan Kerja (jam paten, KTP, tanda tangan)</option>' +
      '<option value="mukafaah|trial">Mukafa\'ah · masa trial</option><option value="mukafaah|tetap">Mukafa\'ah · karyawan tetap</option>' +
      (s.peran === 'dealmaker' ? '<option value="bonus|magang">Ketentuan &amp; bonus Deal Maker · magang</option><option value="bonus|trial">Ketentuan &amp; bonus Deal Maker · trial</option><option value="bonus|tetap">Ketentuan &amp; bonus Deal Maker · tetap</option>' : '') +
      '<option value="kontrak|">Perjanjian Kerja Sama (kontrak)</option></select></label><div data-ks-field></div>' +
      '<p class="ks-pesan" role="status"></p><div class="ks-aksi"><button type="button" class="ts-tombol ts-tombol-kedua" data-ks-pratinjau>Pratinjau</button><button type="button" class="ts-tombol ts-tombol-utama ts-tombol-besar" data-ks-kirim-tawar>Tawarkan ke staf</button></div><div data-ks-pv></div></form>';
    var el = lembar('Tawarkan kesepakatan', h);
    var f = el.querySelector('form');
    function isiField() {
      var p = f.pilih.value.split('|'), t = templat(p[0], s, p[1]);
      f.querySelector('[data-ks-field]').innerHTML = Object.keys(t).filter(function (k) { return FIELD[k]; }).map(function (k) {
        return '<label class="ks-label">' + esc(FIELD[k][0]) + '<input type="' + FIELD[k][1] + '" name="f_' + k + '" value="' + esc(t[k]) + '"></label>';
      }).join('') + ['status', 'tahap', 'versi'].filter(function (k) { return t[k]; }).map(function (k) { return '<input type="hidden" name="f_' + k + '" value="' + esc(t[k]) + '">'; }).join('');
      f.querySelector('[data-ks-pv]').innerHTML = '';
    }
    function baca() {
      var p = f.pilih.value.split('|'), syarat = {};
      Array.prototype.forEach.call(f.querySelectorAll('[name^=f_]'), function (x) {
        var k = x.name.slice(2), v = x.value;
        if (k === 'versi') v = Number(v); else if (x.type === 'number') v = v === '' ? null : Number(v);
        syarat[k] = v;
      });
      if (syarat.mulai && syarat.trial_bulan && p[0] === 'mukafaah') syarat.selesai = syarat.selesai || tambahBulan(syarat.mulai, syarat.trial_bulan);
      if (syarat.mulai && syarat.lama_bulan && p[0] === 'kontrak') syarat.selesai = tambahBulan(syarat.mulai, syarat.lama_bulan);
      return { jenis: p[0], syarat: syarat };
    }
    isiField();
    f.pilih.addEventListener('change', isiField);
    el.addEventListener('click', function (e) {
      if (e.target.closest('[data-ks-pratinjau]')) {
        var b = baca();
        f.querySelector('[data-ks-pv]').innerHTML = isiDokumen({ jenis: b.jenis, syarat: b.syarat, isian: {}, dibuat_at: new Date().toISOString() }, ST.owner.sesi);
        muatTtd(el);
      }
      var t = e.target.closest('[data-ks-kirim-tawar]');
      if (t) {
        var x = baca(); t.disabled = true;
        rpc('ks_owner_tawarkan', { p_email: email, p_jenis: x.jenis, p_syarat: x.syarat })
          .then(function (d) { ST.owner = d; tutup(); renderOwner(); })
          .catch(function (er) { t.disabled = false; pesanDi(el, er.message, true); });
      }
    });
  }
  function bukaOwner(id, email) {
    var s = cariStaf(email), d = (s.dokumen || []).filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var h = riwayatNego(d) + (negoMenunggu(d) ? formBalasNego(d) : '') + isiDokumen(d, ST.owner.sesi);
    if (d.status === 'diisi') h += '<p class="ts-catatan-kecil ks-tak-cetak">Saat Bapak menekan Setujui, tanda tangan Bapak (yang dipakai di sertifikat) otomatis tercantum di surat ini.</p>';
    h += '<p class="ks-pesan" role="status"></p><div class="ks-aksi">';
    if (d.status === 'diisi') h += '<button type="button" class="ts-tombol ts-tombol-kedua" data-ks-revisi>Minta revisi</button><button type="button" class="ts-tombol ts-tombol-utama ts-tombol-besar" data-ks-setujui>Setujui</button>';
    h += '<button type="button" class="ts-tombol ts-tombol-kedua" data-ks-cetak>Cetak / PDF</button>';
    if (d.status !== 'berlaku') h += '<button type="button" class="ts-tombol ts-tombol-kedua" data-ks-batal>Batalkan</button>';
    h += '</div>';
    var el = lembar(JENIS[d.jenis] + ' · ' + (NAMA_LENGKAP[s.email] || s.nama), h);
    el.addEventListener('click', function (e) {
      var tindak = null, pt = e.target.closest('[data-ks-putus]');
      if (pt) {
        var f = el.querySelector('[data-ks-nego-form]'), putusan = pt.getAttribute('data-ks-putus'), bl = f.querySelector('[name=balasan]').value.trim();
        var u = putusan === 'tolak' ? null : syaratBaru(f, d);
        var salah = function (t) { var p = f.querySelector('.ks-pesan'); p.textContent = t; p.className = 'ks-pesan ks-pesan-buruk'; };
        if (putusan !== 'terima' && !bl) return salah('Tulis balasan untuk staf.');
        if (putusan === 'terima' && !Object.keys(u).length) return salah('Ubah isi atau tulis ketentuan tambahan sesuai usulan yang diterima.');
        rpc('ks_owner_nego', { p_id: id, p_putusan: putusan, p_balasan: bl || null, p_syarat: u })
          .then(function (x) { ST.owner = x; tutup(); renderOwner(); }).catch(function (er) { salah(er.message); });
        return;
      }
      if (e.target.closest('[data-ks-setujui]')) tindak = rpc('ks_owner_putus', { p_id: id, p_setuju: true, p_catatan: null });
      else if (e.target.closest('[data-ks-revisi]')) { var c = window.prompt('Catatan revisi untuk staf:'); if (!c) return; tindak = rpc('ks_owner_putus', { p_id: id, p_setuju: false, p_catatan: c }); }
      else if (e.target.closest('[data-ks-batal]')) { if (!window.confirm('Batalkan kesepakatan ini?')) return; tindak = rpc('ks_owner_batal', { p_id: id }); }
      else if (e.target.closest('[data-ks-cetak]')) return window.print();
      if (tindak) tindak.then(function (x) { ST.owner = x; tutup(); renderOwner(); }).catch(function (er) { pesanDi(el, er.message, true); });
    });
  }

  /* ---------- Pasang ---------- */
  function pasangWadah() {
    if ($('ksWadah')) return true;
    var host = $('ksHost'), hal = $('tsHalaman');
    if (!host && (!hal || !hal.parentNode)) return false;
    var w = document.createElement('div'); w.id = 'ksWadah'; w.className = host ? 'ks-wadah ks-wadah-hrd' : 'adm-dash-wrap bd-wrap ks-wadah';
    if (host) host.appendChild(w); else hal.parentNode.insertBefore(w, hal.nextSibling);
    w.addEventListener('click', function (e) {
      var b;
      if ((b = e.target.closest('[data-ks-nego]'))) return bukaNego(Number(b.getAttribute('data-ks-nego')));
      if ((b = e.target.closest('[data-ks-buka]'))) return bukaStaf(Number(b.getAttribute('data-ks-buka')));
      if ((b = e.target.closest('[data-ks-tawar]'))) return bukaTawar(b.getAttribute('data-ks-tawar'));
      if ((b = e.target.closest('[data-ks-lihat]'))) return bukaOwner(Number(b.getAttribute('data-ks-lihat')), b.getAttribute('data-ks-email'));
    });
    return true;
  }
  function muat() {
    if (!pasangWadah()) return;
    if (owner()) rpc('ks_owner_daftar').then(function (d) { ST.owner = d; renderOwner(); }).catch(function () { /* belum tersedia */ });
    else rpc('ks_saya').then(function (d) { ST.data = d; renderStaf(); }).catch(function () { /* bukan staf */ });
  }
  var coba = 0;
  (function tunggu() {
    if (window.MTO_ADMIN && window.MTO_ADMIN.sb && window.MTO_ADMIN.peran) {
      muat();
      window.addEventListener('hashchange', function () { if (!owner()) renderStrip(); if ((location.hash || '') === '#tugas') muat(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') tutup(); });
      /* Owner berganti tampilan (switch): kosongkan lalu muat ulang sesuai orang yang dilihat */
      document.addEventListener('mto-lihat-ganti', function () {
        tutup(); ST.data = null; ST.owner = null;
        var w = $('ksWadah'); if (w) w.innerHTML = '';
        var s = $('ksStrip'); if (s) s.hidden = true;
        muat();
      });
      setInterval(function () { if (lihatSebagai() && (location.hash || '') === '#tugas' && !document.hidden && !$('ksLembar')) muat(); }, 30000);
      return;
    }
    if (++coba > 150) return;
    setTimeout(tunggu, 200);
  })();
})();
