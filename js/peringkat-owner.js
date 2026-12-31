/* Keaktifan pengajar untuk Pembina (admin.html#online): semua pengajar, dari paling aktif sampai yang belum aktif sama sekali. */
(function () {
  'use strict';
  var RENTANG = 'bulan', nomor = 0, DATA = null;
  var NAMA = { sesi: 'lapor sesi', daftar_ulang: 'daftar ulang', latihan: 'latihan', buka: 'hari buka', hubungi: 'hubungi murid' };
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function boleh() { var t = document.body.getAttribute('data-tampilan'); return !!(window.MTO_ADMIN && window.MTO_ADMIN.peran === 'owner') && (!t || t === 'owner'); }
  function baris(p) {
    var li = el('li', p.posisi && p.posisi <= 3 ? 'pr-tiga' : ''), t = el('span', 'pr-nama'), r = p.rinci || {};
    var isi = Object.keys(NAMA).filter(function (j) { return r[j]; }).map(function (j) { return r[j].kali + ' ' + NAMA[j]; }).join(' · ');
    t.append(el('b', '', p.nama), el('small', '', (isi || (p.akun ? 'Punya akun, belum ada kegiatan' : 'Belum punya akun login')) + ' · ' + p.murid + ' murid'));
    li.append(el('span', 'pr-no', p.posisi ? String(p.posisi) : '–'), t, el('span', 'pr-xp' + (p.xp ? '' : ' pr-mati'), p.xp.toLocaleString('id-ID') + ' XP')); return li;
  }
  function gambar(galat) {
    var w = document.getElementById('prOwner'); if (!w) return; w.textContent = '';
    w.appendChild(el('h2', 'ol-judul', 'Keaktifan pengajar'));
    var s = el('div', 'ol-pilih'); [['bulan', 'Bulan ini'], ['semua', 'Semua waktu']].forEach(function (v) { var b = el('button', '', v[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(v[0] === RENTANG)); b.addEventListener('click', function () { RENTANG = v[0]; muat(); }); s.appendChild(b); });
    w.appendChild(s);
    if (galat || !DATA) { w.appendChild(el('p', 'pr-kosong', galat || 'Memuat…')); return; }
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
