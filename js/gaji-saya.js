/* Kartu "Gaji saya" di Beranda After Sales dan Deal Maker: gaji pokok + bonus periode berjalan.
 * Data dari staf_gaji_saya (milik sendiri; Pembina yang memakai Pindah tampilan melihat milik staf itu). */
(function () {
  'use strict';
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var token = 0, kunci = null;
  function rp(n) { return 'Rp' + Number(n || 0).toLocaleString('id-ID'); }
  function tgl(s) { var p = String(s).split('-'); return Number(p[2]) + ' ' + BLN[p[1] - 1].slice(0, 3); }
  function el(tag, kelas, isi) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (isi != null) e.textContent = isi; return e; }
  /* Satu sumber hitungan untuk kartu ini: {total, pokok, ketPokok, bonus, ketBonus} */
  function ringkas(d) {
    var kini = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7), r = {};
    var ini = (d.riwayat_gaji || []).filter(function (g) { return g.bulan === kini; })[0], t = d.trial;
    r.pokok = d.gaji != null ? d.gaji : (t ? t.gaji : null);
    r.ketPokok = r.pokok == null ? 'Belum diatur Pembina'
      : d.gaji == null ? (t.disahkan ? 'Masa trial, sesuai kesepakatan' : 'Masa trial, menunggu pengesahan Pembina')
        : ini && ini.status === 'lunas' ? '✓ ' + BLN[kini.slice(5) - 1] + ' sudah ditransfer' : ini && ini.dibayar_tgl ? BLN[kini.slice(5) - 1] + ', ditransfer ' + tgl(ini.dibayar_tgl) : BLN[kini.slice(5) - 1] + ' belum ditransfer';
    r.lunas = !!(ini && ini.status === 'lunas');
    var b = d.bonus_dm, jalan = (d.bonus || []).filter(function (x) { return x.berjalan; })[0];
    var tunda = (d.bonus || []).filter(function (x) { return !x.berjalan && !x.dibayar_tgl; }).reduce(function (a, x) { return a + x.jumlah; }, 0);
    var lama = ((d.bonus_dm_siklus || {}).bonus || []).filter(function (x) { return !x.berjalan && !x.dibayar_tgl; }).reduce(function (a, x) { return a + x.jumlah; }, 0);
    if (b && b.tahap) {
      r.bonus = b.jumlah + lama;
      r.ketBonus = tgl(b.mulai) + '–' + tgl(b.akhir) + (b.tahap !== 'tetap' ? ' · fee ' + (b.silver + b.gold + b.platinum) + ' closing' : (b.target ? ' · target tercapai' : ' · 1% daftar ulang') + (b.berikut ? '; kurang ' + rp(b.berikut - b.baru) + ' ke tingkat berikutnya' : ''));
      if (lama) r.ketBonus = rp(lama) + ' siklus lalu belum ditransfer';
      if (b.tahap !== 'tetap') r.namaBonus = 'Fee closing';
    }
    else if (lama) { r.bonus = lama; r.ketBonus = rp(lama) + ' siklus lalu belum ditransfer'; }
    else if ((d.bonus_dm_siklus || {}).gagal) { r.bonus = null; r.ketBonus = 'Gagal dihitung, hubungi Pembina'; }
    else if (jalan) {
      r.bonus = jalan.jumlah + tunda;
      r.ketBonus = tunda ? rp(tunda) + ' siklus lalu belum ditransfer' : tgl(jalan.mulai) + '–' + tgl(jalan.akhir) + (jalan.omset > jalan.batas ? ' · batas sudah lewat' : ' · kurang ' + rp(jalan.batas - jalan.omset) + ' agar cair');
    }
    r.total = r.pokok == null && !r.bonus ? null : (r.pokok || 0) + (r.bonus || 0);
    return r;
  }
  function kolom(nama, nilai, ket, lunas) {
    var k = el('span', 'gs-kolom'); k.appendChild(el('small', '', nama)); k.appendChild(el('b', '', nilai)); k.appendChild(el('small', lunas ? 'gs-lunas' : '', ket)); return k;
  }
  function gambar(d, lihat) {
    var r = ringkas(d);
    document.querySelectorAll('[data-gaji-saya]').forEach(function (a) {
      a.textContent = '';
      a.href = 'gaji' + (lihat ? '?lihat=' + encodeURIComponent(lihat) : '');
      var atas = el('span', 'gs-atas'), kiri = el('span');
      kiri.appendChild(el('small', '', lihat ? 'Gaji ' + d.nama + ' · perkiraan berikutnya' : 'Gaji saya · perkiraan berikutnya'));
      kiri.appendChild(el('b', 'gs-total', r.total == null ? 'Belum diatur' : rp(r.total)));
      atas.appendChild(kiri); atas.appendChild(el('span', 'gs-buka', 'Rincian ›')); a.appendChild(atas);
      var bagi = el('span', 'gs-bagi');
      bagi.appendChild(kolom('Gaji pokok', r.pokok == null ? '—' : rp(r.pokok), r.ketPokok, r.lunas));
      if (r.ketBonus) bagi.appendChild(kolom(r.namaBonus || 'Bonus', r.bonus == null ? '—' : rp(r.bonus), r.ketBonus));
      a.appendChild(bagi); a.hidden = false;
    });
  }
  /* paksa = ambil ulang angka tanpa menyembunyikan kartu (dipakai setelah omset disegarkan) */
  function muat(paksa) {
    paksa = paksa === true;
    var A = window.MTO_ADMIN; if (!A || !A.sb) return;
    var lihat = A.peran === 'owner' || A.peran === 'hrd' ? (window.MTO_LIHAT_SEBAGAI && window.MTO_LIHAT_SEBAGAI()) || '' : '';
    var tombol = document.getElementById('admGaji');
    if (tombol && A.peran === 'owner') { tombol.hidden = !lihat; tombol.href = 'gaji' + (lihat ? '?lihat=' + encodeURIComponent(lihat) : ''); }
    var k = A.peran + '|' + lihat; if (k === kunci && !paksa) return;
    var sama = k === kunci;
    kunci = k; var saya = ++token;
    if (!sama) {
      document.querySelectorAll('[data-gaji-saya]').forEach(function (a) { a.hidden = true; });
    }
    if (A.peran === 'owner' && !lihat) return;
    A.sb.rpc('staf_gaji_saya', { p_lihat: lihat || null }).then(function (r) {
      if (saya !== token) return;
      if (r.error || !r.data) { kunci = null; return; } /* kartu tidak tampil; dicoba lagi saat tampilan berganti */
      gambar(r.data, lihat);
    }, function () { if (saya === token) kunci = null; });
  }
  document.addEventListener('mto-lihat-ganti', muat);
  window.MTO_GAJI_MUAT = muat;
})();
