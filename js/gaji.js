/* Halaman Gaji & Bonus tim admin: hanya data sendiri (Pembina bisa ?lihat=email). */
(function () {
  'use strict';
  var URL_SB = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var KUNCI = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var JS_SB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var sb;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rp(n) { return 'Rp' + Number(n || 0).toLocaleString('id-ID'); }
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function tgl(s) { var p = String(s).split('-'); return Number(p[2]) + ' ' + BLN[p[1] - 1] + ' ' + p[0]; }
  function bulan(s) { var p = String(s).split('-'); return BLN[p[1] - 1] + ' ' + p[0]; }
  function pesan(t) { $('gjPesan').textContent = t; $('gjPesan').hidden = !t; }
  function lencana(k, t) { return '<span class="gj-stat ' + k + '">' + t + '</span>'; }
  function kartu(judul, sub, nilai, stat, bukti) {
    return '<article class="gj-kartu"><div class="gj-baris"><div>' + esc(judul) + '<small>' + esc(sub) + '</small></div><b>' + nilai + '</b></div>' + stat + (bukti || '') + '</article>';
  }
  function buktiTf(b, url) {
    var u = b.path && url[b.path];
    return u ? '<a class="gj-bukti" href="' + esc(u) + '" target="_blank" rel="noopener">' + (/\.pdf$/i.test(b.path) ? '<span>Buka bukti transfer (PDF)</span>' : '<img src="' + esc(u) + '" alt="Bukti transfer">') + '</a>' : '';
  }
  function hitungDm(b) {
    return '<p class="gj-ket gj-hitung">' + (b.tahap === 'tetap'
      ? 'Bonus omzet peserta baru: ' + (b.target ? rp(b.target) : 'belum tercapai') + '<br>1% dari daftar ulang: ' + rp(b.persen)
      : 'Fee closing: ' + b.silver + ' Silver, ' + b.gold + ' Gold, ' + b.platinum + ' Platinum') + '</p>';
  }
  function gambar(d, url) {
    var bonus = d.bonus || [], riwayat = d.riwayat_gaji || [], kini = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
    var tunggu = bonus.filter(function (b) { return !b.berjalan && !b.dibayar_tgl; }).reduce(function (a, b) { return a + b.jumlah; }, 0);
    var sk = d.bonus_dm_siklus || {}, lalu = (sk.bonus || []).filter(function (b) { return !b.berjalan; });
    tunggu += lalu.filter(function (b) { return !b.dibayar_tgl; }).reduce(function (a, b) { return a + b.jumlah; }, 0);
    var ini = riwayat.filter(function (g) { return g.bulan === kini; })[0];
    if (d.gaji && !ini) riwayat = [{ bulan: kini, jumlah: d.gaji }].concat(riwayat);
    tunggu += riwayat.filter(function (g) { return g.status !== 'lunas'; }).reduce(function (a, g) { return a + (g.jumlah || d.gaji || 0); }, 0);
    $('gjNama').textContent = d.nama;
    if (d.peran === 'hrd' || d.peran === 'medsos') { var k = document.querySelector('.gj-kembali'); k.href = 'hrd'; k.textContent = '‹ Panel'; } /* panel mereka bukan Admin */
    /* Deal Maker: perkiraan bonus (tetap) atau fee closing (magang/trial) periode berjalan */
    var bd = d.bonus_dm, tr = d.trial;
    var ada = bd && bd.tahap, tetap = ada && bd.tahap === 'tetap';
    $('gjDm').hidden = d.peran !== 'dealmaker' || (!ada && !lalu.length && !sk.gagal);
    var dm = sk.gagal ? '<p class="gj-ket" role="alert">Riwayat bonus belum bisa dihitung. Hubungi Pembina.</p>' : '';
    if (ada) dm += kartu(tgl(bd.mulai) + ' sampai ' + tgl(bd.akhir), 'Omzet peserta baru ' + rp(bd.baru) + ' · daftar ulang ' + rp(bd.ulang), rp(bd.jumlah),
      hitungDm(bd) + (tetap && bd.berikut ? '<p class="gj-ket">Kurang ' + rp(bd.berikut - bd.baru) + ' ke tingkat ' + rp(bd.berikut) + '</p>' : '') + lencana('nanti', 'Perkiraan, periode masih berjalan'));
    $('gjDmIsi').innerHTML = dm + lalu.map(function (b) {
      return kartu(tgl(b.mulai) + ' sampai ' + tgl(b.akhir), 'Omzet peserta baru ' + rp(b.omset) + (b.tahap ? ' · daftar ulang ' + rp(b.ulang) : ''), rp(b.jumlah),
        (b.tahap ? hitungDm(b) : '') + (b.dibayar_tgl ? lencana('lunas', '✓ Sudah ditransfer ' + tgl(b.dibayar_tgl)) : b.jumlah > 0 ? lencana('belum', 'Belum ditransfer') : lencana('nanti', 'Tidak ada yang cair')), buktiTf(b, url));
    }).join('');
    $('gjHero').innerHTML = '<small>Menunggu ditransfer</small><b>' + rp(tunggu) + '</b><small>' + (tunggu ? 'Angkanya sudah tercatat, belum dicentang Finance.' : 'Tidak ada yang tertunda.') + '</small>';
    $('gjBonus').hidden = !bonus.length;
    $('gjBonusDaftar').innerHTML = bonus.map(function (b) {
      var capai = b.omset > b.batas, kurang = rp(b.batas - b.omset);
      var stat = b.dibayar_tgl ? lencana('lunas', '✓ Sudah ditransfer ' + tgl(b.dibayar_tgl)) : b.berjalan ? lencana('nanti', capai ? 'Batas sudah lewat, siklus masih berjalan' : 'Kurang ' + kurang + ' lagi agar bonus cair') : capai ? lencana('belum', 'Belum ditransfer') : lencana('nanti', 'Tidak cair: omset tidak melewati batas');
      return kartu(tgl(b.mulai) + ' sampai ' + tgl(b.akhir), 'Omset ' + rp(b.omset) + ' · batas ' + rp(b.batas), rp(b.jumlah), stat, buktiTf(b, url));
    }).join('');
    $('gjGajiDaftar').innerHTML = riwayat.map(function (g) {
      var ok = g.status === 'lunas';
      return kartu(bulan(g.bulan), 'Gaji bulanan', rp(g.jumlah != null ? g.jumlah : d.gaji), ok ? lencana('lunas', '✓ Sudah ditransfer' + (g.dibayar_tgl ? ' ' + tgl(g.dibayar_tgl) : '')) : g.dibayar_tgl ? lencana('nanti', 'Jadwal transfer ' + tgl(g.dibayar_tgl)) : lencana('belum', 'Belum ditransfer'), buktiTf(g, url));
    }).join('') || (tr ? kartu('Masa trial', tr.disahkan ? 'Sesuai kesepakatan' : 'Menunggu pengesahan Pembina', rp(tr.gaji), lencana('nanti', 'Per bulan')) : '<p class="gj-ket">Gaji bulanan belum diatur.</p>');
    pesan(''); $('gjIsi').hidden = false;
  }
  function mulai() {
    sb.auth.getSession().then(function (r) {
      if (!(r.data && r.data.session)) { location.replace('login'); return; }
      return sb.rpc('staf_gaji_saya', { p_lihat: new URLSearchParams(location.search).get('lihat') }).then(function (x) {
        if (x.error) throw new Error(x.error.message);
        var d = x.data, paths = (d.bonus || []).concat((d.bonus_dm_siklus || {}).bonus || [], d.riwayat_gaji || []).map(function (b) { return b.path; }).filter(Boolean);
        var tautan = paths.length ? sb.storage.from('bukti-gaji').createSignedUrls(paths, 3600) : Promise.resolve({});
        return tautan.then(function (t) { var m = {}; (t.data || []).forEach(function (y) { if (y.signedUrl) m[y.path] = y.signedUrl; }); gambar(d, m); });
      });
    }).catch(function (e) { pesan(e.message); });
  }
  var sc = document.createElement('script'); sc.src = JS_SB;
  sc.onload = function () { sb = window.supabase.createClient(URL_SB, KUNCI); mulai(); };
  sc.onerror = function () { pesan('Gagal memuat. Periksa koneksi lalu muat ulang.'); };
  document.head.appendChild(sc);
})();
