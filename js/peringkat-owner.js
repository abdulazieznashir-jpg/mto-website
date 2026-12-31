/* Keaktifan pengajar untuk Pembina (admin.html#online): semua pengajar, dari paling aktif sampai yang belum aktif sama sekali. */
(function () {
  'use strict';
  var RENTANG = 'bulan', nomor = 0, DATA = null;
  var NAMA = { jadwal: 'konfirmasi jadwal', sesi: 'lapor sesi', daftar_ulang: 'daftar ulang', latihan: 'latihan', buka: 'hari buka', hubungi: 'hubungi murid' };
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function boleh() { var t = document.body.getAttribute('data-tampilan'); return !!(window.MTO_ADMIN && window.MTO_ADMIN.peran === 'owner') && (!t || t === 'owner'); }
  function baris(p) {
    var li = el('li', p.posisi && p.posisi <= 3 ? 'pr-tiga' : ''), t = el('span', 'pr-nama'), r = p.rinci || {};
    var isi = Object.keys(NAMA).filter(function (j) { return r[j]; }).map(function (j) { return r[j].kali + ' ' + NAMA[j]; }).join(' · ');
    t.append(el('b', '', p.nama), el('small', '', (isi || (p.akun ? 'Punya akun, belum ada kegiatan' : 'Belum punya akun login')) + ' · ' + p.murid + ' murid'), el('small', p.jadwal && !p.belum_jam ? 'pr-dapat' : '', jadwalTeks(p)));
    li.append(el('span', 'pr-no', p.posisi ? String(p.posisi) : '–'), t, el('span', 'pr-xp' + (p.xp ? '' : ' pr-mati'), p.xp.toLocaleString('id-ID') + ' XP')); return li;
  }
  /* Status jadwal selalu untuk bulan berjalan, apa pun rentang XP yang dipilih. */
  function jadwalTeks(p) {
    var j = (p.kosong_menit / 60).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jam kosong per minggu';
    return p.jadwal ? (p.belum_jam ? 'Sudah dikonfirmasi, tetapi kini ' + p.belum_jam + ' murid tanpa jam · ' : 'Jadwal cocok ✓ · ') + (p.kosong_menit ? j : 'sedang penuh') : 'Jadwal belum dikonfirmasi · ' + (p.belum_jam ? p.belum_jam + ' murid tanpa jam · ' : '') + (p.kosong_menit ? j : 'jam kosong belum diisi');
  }
  function kartuJadwal() {
    var belum = DATA.filter(function (p) { return !p.jadwal; }), k = el('div', 'pr-jadwal'), b = el('button', '', 'Salin pengingat untuk grup WhatsApp'); b.type = 'button';
    k.append(el('b', '', 'Konfirmasi jadwal bulan ini: ' + (DATA.length - belum.length) + ' dari ' + DATA.length + ' pengajar'), el('p', '', 'Pengingat otomatis dikirim tanggal 1, 4, 8, dan 15 pukul 09.00 ke yang belum. Pengajar tanpa akun tidak menerimanya.'));
    if (!belum.length) return k;
    b.addEventListener('click', function () {
      var t = "Assalamu'alaikum Ustadz/Ustadzah. Mohon cocokkan jam murid dan jam kosong bulan ini di mahkotatahfizh.com, menu Saya, tombol Cocokkan sekarang. Dari jam kosong itulah kami mencarikan murid baru. Dapat 100 XP.\n\nYang belum:\n" + belum.map(function (p, i) { return (i + 1) + '. ' + p.nama; }).join('\n');
      var gagal = function () { b.textContent = 'Belum bisa menyalin. Coba di browser lain.'; };
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { b.textContent = 'Tersalin ✓ Tempel di grup'; }, gagal); else gagal();
    });
    k.appendChild(b); return k;
  }
  function gambar(galat) {
    var w = document.getElementById('prOwner'); if (!w) return; w.textContent = '';
    w.appendChild(el('h2', 'ol-judul', 'Keaktifan pengajar'));
    var s = el('div', 'ol-pilih'); [['bulan', 'Bulan ini'], ['semua', 'Semua waktu']].forEach(function (v) { var b = el('button', '', v[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(v[0] === RENTANG)); b.addEventListener('click', function () { RENTANG = v[0]; muat(); }); s.appendChild(b); });
    w.appendChild(s);
    if (galat || !DATA) { w.appendChild(el('p', 'pr-kosong', galat || 'Memuat…')); return; }
    w.appendChild(kartuJadwal());
    [['', DATA.filter(function (p) { return p.xp > 0; })], ['Belum aktif, sudah punya akun', DATA.filter(function (p) { return !p.xp && p.akun; })], ['Belum punya akun', DATA.filter(function (p) { return !p.xp && !p.akun; })]].forEach(function (g) {
      if (g[0] && g[1].length) w.appendChild(el('h3', 'pr-hari', g[0] + ' (' + g[1].length + ')'));
      if (g[1].length) { var ul = el('ol', 'pr-daftar'); g[1].forEach(function (p) { ul.appendChild(baris(p)); }); w.appendChild(ul); }
      else if (!g[0]) w.appendChild(el('p', 'pr-kosong', 'Belum ada kegiatan pada rentang ini.'));
    });
    w.appendChild(el('p', 'ol-catat', 'XP mengukur kerajinan memakai website, bukan mutu mengajar. Pengajar hanya melihat 10 teratas dan posisi sekitarnya; daftar yang belum aktif hanya tampil di sini.'));
  }
  function muat() {
    var sb = window.MTO_ADMIN && window.MTO_ADMIN.sb; if (!sb || !boleh()) return;
    var n = ++nomor; if (!DATA) gambar();
    Promise.resolve(sb.rpc('owner_peringkat_guru', { p_rentang: RENTANG })).then(function (r) { if (n !== nomor) return; if (r.error || !Array.isArray(r.data)) throw new Error(); DATA = r.data; gambar(); })
      .catch(function () { if (n === nomor) { DATA = null; gambar('Belum bisa dimuat. Buka lagi halaman ini.'); } });
  }
  var terbuka = false;
  setInterval(function () { var kini = location.hash === '#online' && boleh(); if (kini && !terbuka && window.MTO_ADMIN.sb) { terbuka = true; muat(); } else if (!kini) terbuka = false; }, 700);
})();
