/* Halaman Keuangan (Finance + Pembina): mukafaah pengajar, gaji tim, rekening, dan centang transfer.
 * Semua data lewat RPC SECURITY DEFINER yang memeriksa akses di database (_boleh_keuangan). */
(function () {
  var URL_SB = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var KUNCI = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var JS_SB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var $ = function (id) { return document.getElementById(id); };
  var sb, REK = {}, MK = [], GJ = [], PER = null, BULAN = '', OWNER = false, BK = [], KR = [], UP = null, SIBUK = false, FMK = 'semua', RP = [], RP_GAGAL = false, BN_GAGAL = false, BULAN_DATA = '', SIBUK_BAYAR = false;
  var SARING = { semua: '', lunas: 'sudah ditransfer', belum: 'belum ditransfer', rek: 'belum punya rekening' };
  var KATEGORI = { murid_kurang: 'Murid belum masuk hitungan', tarif_salah: 'Tarif / jenis peserta keliru', pertemuan: 'Jumlah pertemuan / prorata', bonus: 'Bonus belum masuk', belum_masuk: 'Transfer belum masuk', lainnya: 'Lainnya' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rp(n) { return n == null ? '—' : Number(n).toLocaleString('id-ID'); }
  function tgl(s) { try { return new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return s || ''; } }
  function pesan(t, buruk) { var p = $('kgPesan'); p.hidden = !t; p.textContent = t || ''; p.className = 'kg-pesan' + (buruk ? ' bad' : ''); }
  function rpc(n, a) { return sb.rpc(n, a || {}).then(function (r) { if (r.error) throw new Error(r.error.message); return r.data; }); }
  function hariIni() { var d = new Date(Date.now() + 7 * 3600e3); return d.toISOString().slice(0, 10); }

  function rekCell(email, nama) {
    var r = REK[email], ubah = '<button type="button" class="kg-mini" data-rek="' + esc(email) + '" data-nama="' + esc(nama) + '">' + (r ? 'Ubah' : 'Isi rekening') + '</button>';
    return '<td class="k-bank" data-label="Bank">' + (r ? esc(r.bank) : '<span class="kg-kosong">Rekening kosong</span>') + '</td>' +
      '<td class="k-rek kg-rek" data-label="No. rekening">' + (r ? '<span class="kg-no">' + esc(r.no_rek) + '</span><button type="button" class="kg-salin" data-salin="' + esc(String(r.no_rek).replace(/[^0-9]/g, '')) + '">Salin</button>' : '') + ubah + '</td>';
  }
  function lencanaStat(kelas, teks) { return '<span class="kg-stat ' + kelas + '">' + teks + '</span>'; }
  function tombolBayar(attr, email, ok, mati, teks) {
    return '<button type="button" class="' + (ok ? 'kg-batal' : 'kg-bayar') + '" ' + attr + '="' + esc(email) + '" data-ok="' + (ok ? 1 : 0) + '"' + (mati ? ' disabled' : '') + '>' + (ok ? 'Batalkan tanda' : (teks || 'Tandai sudah ditransfer')) + '</button>';
  }
  /* Menandai transfer selalu lewat konfirmasi supaya tidak tercentang karena salah sentuh. */
  function yakin(ok, nama, jumlah, email) {
    var r = REK[email];
    return window.confirm(ok ? 'Batalkan tanda "sudah ditransfer" untuk ' + nama + '?'
      : 'Tandai ' + nama + ' sudah ditransfer Rp' + rp(jumlah) + (r ? ' ke ' + r.bank + ' ' + r.no_rek : '') + '?');
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-salin]'); if (!t) return;
    var selesai = function (ok) { t.textContent = ok ? 'Tersalin' : 'Gagal'; setTimeout(function () { t.textContent = 'Salin'; }, 1600); };
    if (!navigator.clipboard) return selesai(false);
    navigator.clipboard.writeText(t.getAttribute('data-salin')).then(function () { selesai(true); }, function () { selesai(false); });
  });

  /* Kartu rekap sekaligus tombol saring: semua, sudah ditransfer, atau belum. */
  function kartu(f, aktif, kelas, judul, nilai) {
    return '<button type="button" class="' + kelas + '" data-f="' + f + '" aria-pressed="' + (aktif === f) + '"><small>' + judul + '</small><b>Rp' + rp(nilai) + '</b></button>';
  }
  function ketSaring(el, f, n, sebutan) {
    el.hidden = f === 'semua';
    el.innerHTML = f === 'semua' ? '' : 'Menampilkan ' + n + ' ' + sebutan + ' yang ' + SARING[f] + '. <button type="button" class="kg-mini" data-f="semua">Tampilkan semua</button>';
  }
  function pasangSaring(idRekap, idKet, ambil, atur) {
    [idRekap, idKet].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        var t = e.target.closest('[data-f]'); if (!t) return;
        var f = t.getAttribute('data-f');
        atur(ambil() === f ? 'semua' : f);
        var b = $(idRekap).querySelector('[data-f="' + ambil() + '"]'); if (b) b.focus({ preventScroll: true });
      });
    });
  }
  /* Yang sudah diterima pengajar = transfer periode itu + koreksi yang sudah dibayar. Hanya koreksi yang memang bagian dari
     hitungan gaji (bonus, prorata, dsb. di luar total), dan jumlahnya tidak boleh melebihi total. */
  function hitungBayar(g) {
    var d = g.data || {}, b = d.bayar, total = d.total || 0, ok = !!(b && b.status === 'lunas');
    var transfer = ok ? (b.jumlah == null ? total : Number(b.jumlah)) : 0;
    var koreksi = KR.reduce(function (a, k) { return a + (k.status === 'dibayar' && (k.kategori === 'murid_kurang' || k.kategori === 'tarif_salah') && k.email === g.email && k.periode === PER.periode && k.gelombang === PER.gelombang ? (k.selisih || 0) : 0); }, 0);
    var dobel = (d.koreksi || []).reduce(function (a, k) { return a + (k.cek_ulang ? dobelAcc(d, k) : 0); }, 0);
    var dibayar = transfer >= total ? transfer : Math.min(total, transfer + Math.max(0, koreksi));
    /* Murid menyusul masuk data setelah koreksinya di-ACC dan ditransfer: itu bukan kekurangan baru. */
    return { total: total, ok: ok, dibayar: dibayar, kurang: Math.max(0, total - (ok ? dobel : 0) - dibayar) };
  }

  function namaMirip(a, b) { a = kecil(a).trim(); b = kecil(b).trim(); return !!a && !!b && (a === b || b.indexOf(a + ' ') === 0 || a.indexOf(b + ' ') === 0); }
  /* Bagian koreksi ACC yang muridnya kemudian masuk data. Bila nama muridnya tidak cocok, tidak dikurangi supaya kekurangan yang asli tetap tampil. */
  function dobelAcc(d, k) {
    var n = Number(k.lebih || 0);
    if (k.murid) n = (d.rincian || []).reduce(function (a, r) { return a + (namaMirip(r.nama, k.murid) ? Number(r.tarif || 0) : 0); }, 0);
    return Math.min(Number(k.jumlah || 0), n);
  }
  /* Koreksi yang sudah di-ACC: sudah ada di dalam total periode (dihitung di database). */
  function koreksiAcc(d) { return ((d || {}).koreksi || []).reduce(function (a, k) { return a + Number(k.jumlah || 0); }, 0); }

  /* ---------- Mukafaah ---------- */
  function muatMk() {
    if (!PER) return;
    $('kgMkBody').innerHTML = '<tr><td colspan="10">Memuat…</td></tr>';
    return Promise.all([rpc('admin_mukafaah', { p_periode: PER.periode, p_gel: PER.gelombang }), rpc('keu_rekening_daftar'), rpc('keu_bukti_daftar', { p_periode: PER.periode, p_gel: PER.gelombang }), rpc('keu_rapat_daftar').then(function (r) { RP_GAGAL = false; return r; }, function () { RP_GAGAL = true; return []; })]).then(function (x) {
      MK = x[0] || []; REK = x[1] || {}; BK = x[2] || []; RP = x[3] || []; gambarMk();
    }).catch(function (e) { $('kgMkBody').innerHTML = '<tr><td colspan="10" class="kg-kosong">' + esc(e.message) + '</td></tr>'; });
  }
  /* Bonus rapat menempel pada guru: tidak terikat periode, tampil sampai ditransfer. */
  function kecil(e) { return String(e || '').toLowerCase(); }
  /* Rapat ikut transfer gelombang guru itu: siap dibayar pada tanggal cairnya, atau saat halaman gelombang itu dibuka. */
  function waktunya(v) {
    if (!v.cair || v.cair <= hariIni()) return true;
    var d = MK.length ? MK[0].data || {} : {};
    return !!PER && PER.gelombang === v.gel && d.cair === v.cair;
  }
  function rapatGuru(email) {
    var h = { tunggu: [], nanti: [], lunas: [], antre: [], jumlah: 0 };
    RP.forEach(function (r) {
      r.hadir.forEach(function (x) {
        if (kecil(x.email) !== kecil(email)) return;
        var v = { id: r.id, tanggal: r.tanggal, tarif: r.tarif, dibayar: x.dibayar_tgl, gel: x.gel_bayar, cair: x.cair };
        if (r.status !== 'disetujui') h.antre.push(v);
        else if (x.dibayar_tgl) h.lunas.push(v);
        else if (!waktunya(v)) h.nanti.push(v);
        else { h.tunggu.push(v); h.jumlah += r.tarif; }
      });
    });
    return h;
  }
  /* Guru yang punya bonus rapat tetapi tidak mengajar di periode ini tetap harus terlihat. */
  function daftarGuru() {
    var ada = {}; MK.forEach(function (g) { ada[kecil(g.email)] = true; });
    var lain = [];
    RP.forEach(function (r) {
      r.hadir.forEach(function (x) { var h = rapatGuru(x.email); if (!ada[kecil(x.email)] && (h.jumlah || h.antre.length || h.lunas.some(function (v) { return Date.now() - new Date(v.dibayar) < 14 * 864e5; }))) { ada[kecil(x.email)] = true; lain.push({ email: x.email, nama: x.nama, data: { total: 0 } }); } });
    });
    return MK.concat(lain);
  }
  function bayarRapat(email, daftar, tanggal) {
    var gagal = [], sebab = '';
    return daftar.reduce(function (p, x) {
      return p.then(function () { return rpc('keu_rapat_bayar', { p_id: x.id, p_email: email, p_tgl: tanggal }).catch(function (e) { gagal.push(x.tanggal ? tgl(x.tanggal) : 'rapat'); sebab = e.message; }); });
    }, Promise.resolve()).then(function () { if (gagal.length) throw new Error('Bonus rapat ' + gagal.join(', ') + ' BELUM tercatat (' + sebab + '). Jangan transfer ulang; cek dulu lalu tandai rapatnya saja.'); });
  }
  function tambahanGuru(g, rapat, ok) {
    var isi = '';
    if (rapat.tunggu.length) isi += item('+ Bonus rapat' + (rapat.tunggu.length > 1 ? ' (' + rapat.tunggu.length + '×)' : ''), esc(rapat.tunggu.map(function (x) { return tgl(x.tanggal); }).join(', ')), rapat.jumlah,
      '<button type="button" class="kg-mini" data-rapat-bayar="' + esc(g.email) + '">' + (!ok && g.data.total ? 'Transfer rapat saja' : 'Tandai rapat sudah ditransfer') + '</button>');
    KR.filter(function (k) { return k.email === g.email && k.status === 'diajukan'; }).forEach(function (k) {
      isi += item('+ Koreksi menunggu', esc(k.periode + ' ' + k.gelombang + ' · ' + (KATEGORI[k.kategori] || k.kategori)), k.selisih || null, '<button type="button" class="kg-mini" data-ke-koreksi>Proses di Koreksi</button>');
    });
    var acc = koreksiAcc(g.data);
    if (acc) isi += '<p class="kg-catatan">Total sudah termasuk koreksi yang di-ACC: +Rp' + rp(acc) + '.</p>';
    if (((g.data || {}).koreksi || []).some(function (k) { return k.cek_ulang; })) isi += ok ? '<p class="kg-catatan kg-awas">Data murid bertambah setelah ditransfer, padahal ada koreksi yang sudah ikut dibayar. Cocokkan nama muridnya sebelum mentransfer tambahan apa pun.</p>' : '<p class="kg-catatan kg-awas" role="alert">Data murid bertambah setelah koreksi di-ACC, bisa terhitung dua kali. Batalkan ACC di tab Koreksi, lalu cek lagi sebelum transfer. <button type="button" class="kg-mini" data-ke-koreksi>Buka Koreksi</button></p>';
    rapat.nanti.forEach(function (x) {
      isi += '<p class="kg-catatan">Bonus rapat ' + esc(tgl(x.tanggal)) + ' Rp' + rp(x.tarif) + ': ikut transfer gelombang ' + esc(String(x.gel).slice(1)) + ', cair ' + esc(tgl(x.cair)) + '.</p>';
    });
    if (rapat.antre.length) isi += '<p class="kg-catatan">Bonus rapat ' + esc(rapat.antre.map(function (x) { return tgl(x.tanggal); }).join(', ')) + ' (Rp' + rp(rapat.antre.reduce(function (a, x) { return a + x.tarif; }, 0)) + ') belum bisa cair: menunggu persetujuan Pembina.</p>';
    if (rapat.lunas.length) isi += '<details class="kg-riwayat"><summary>Rapat sudah ditransfer (' + rapat.lunas.length + ')</summary>' + rapat.lunas.map(function (x) {
      return item('Rapat ' + esc(tgl(x.tanggal)), 'Ditransfer ' + esc(tgl(x.dibayar)), x.tarif, '<button type="button" class="kg-batal" data-rapat-batal="' + esc(g.email) + '" data-id="' + x.id + '">Batalkan tanda</button>');
    }).join('') + '</details>';
    return isi;
  }
  function ringkasan(d, tot, lunas, sisa, peserta, nBayar, nLunas) {
    var pct = tot ? Math.floor(lunas / tot * 100) : 0, jalan = !!d.berjalan;
    var waktu = !d.mulai ? '' : '<p class="kg-waktu ' + (jalan ? 'jalan' : (sisa ? 'tempo' : 'beres')) + '"><b>' +
      (jalan ? 'Periode masih berjalan' : (sisa ? 'Sudah jatuh tempo' : 'Semua sudah disalurkan')) + '</b><span>' +
      esc(tgl(d.mulai)) + ' – ' + esc(tgl(d.berakhir)) + ' · cair ' + esc(tgl(d.cair)) + '</span></p>';
    return waktu + '<div class="kg-maju"><div class="kg-maju-teks"><span>' + nLunas + ' dari ' + nBayar + ' pengajar lunas · ' + peserta + ' peserta</span><b>' + pct + '%</b></div>' +
      '<div class="kg-bar-maju" role="progressbar" aria-label="Bagian gaji yang sudah disalurkan" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><span style="width:' + pct + '%"></span></div></div>';
  }
  function gambarMk() {
    var q = ($('kgCari').value || '').toLowerCase();
    var tot = 0, lunas = 0, sisa = 0, peserta = 0, nBayar = 0, nLunas = 0, nRek = 0, rapatSisa = 0, nRapat = 0, semua = daftarGuru();
    semua.forEach(function (g) {
      var h = hitungBayar(g), r = rapatGuru(g.email); tot += h.total; lunas += h.dibayar; sisa += h.kurang; peserta += ((g.data || {}).rincian || []).length;
      rapatSisa += r.jumlah; if (r.jumlah) nRapat++;
      if (h.total) { nBayar++; if (!h.kurang) nLunas++; }
      if ((h.kurang || r.jumlah) && !REK[g.email]) nRek++;
    });
    var lm = $('kgLencanaMk'); lm.hidden = !nRapat; lm.textContent = String(nRapat);
    var d0 = MK.length ? MK[0].data || {} : {};
    if (FMK === 'rek' && !nRek) FMK = 'semua';
    $('kgStatus').innerHTML = (RP_GAGAL ? '<p class="kg-waktu tempo" role="alert"><b>Bonus rapat gagal dimuat</b><span>Total belum lengkap. Muat ulang halaman sebelum transfer.</span></p>' : '') + (MK.length ? '' : '');
    $('kgStatus').innerHTML += MK.length ? ringkasan(d0, tot, lunas, sisa, peserta, nBayar, nLunas) : '';
    $('kgRekap').innerHTML = kartu('semua', FMK, 'total', 'Total gaji', tot) + kartu('lunas', FMK, 'ok', 'Sudah disalurkan', lunas) + kartu('belum', FMK, d0.berjalan ? 'nanti' : 'belum', 'Belum disalurkan', sisa) +
      (nRek ? '<button type="button" class="kg-chip" data-f="rek" aria-pressed="' + (FMK === 'rek') + '">' + nRek + ' pengajar belum punya rekening</button>' : '') +
      (rapatSisa ? '<p class="kg-rapat-total">+ Bonus rapat belum ditransfer: <b>Rp' + rp(rapatSisa) + '</b> (' + nRapat + ' pengajar), tertulis di bawah namanya.</p>' : '');
    var tampil = semua.filter(function (g) {
      var h = hitungBayar(g), perlu = h.kurang || rapatGuru(g.email).jumlah;
      if (FMK === 'lunas' && !h.dibayar) return false;
      if (FMK === 'belum' && !perlu) return false;
      if (FMK === 'rek' && (!perlu || REK[g.email])) return false;
      return !q || (g.nama || '').toLowerCase().indexOf(q) !== -1;
    });
    /* Yang belum dibayar di atas, yang tidak punya gaji periode ini paling bawah. */
    var urut = function (g) { var h = hitungBayar(g); return h.kurang || rapatGuru(g.email).jumlah ? 0 : (h.total ? 1 : 2); };
    tampil = tampil.slice().sort(function (a, b) { return urut(a) - urut(b) || String(a.nama).localeCompare(String(b.nama), 'id'); });
    ketSaring($('kgSaringMk'), FMK, tampil.length, 'pengajar');
    var no = 0;
    $('kgMkBody').innerHTML = tampil.map(function (g) {
      var d = g.data || {}, b = d.bayar, h = hitungBayar(g), ok = h.ok, n = (d.rincian || []).length;
      var jk = /^l/i.test(g.jk || '') ? 'Ikhwan' : (/^p/i.test(g.jk || '') ? 'Akhwat' : '');
      var stat = !h.total ? lencanaStat('nol', 'Tidak ada gaji') : ok ? (h.kurang ? lencanaStat('kurang', 'Kurang Rp' + rp(h.kurang)) : lencanaStat('lunas', 'Sudah ditransfer')) : (d.berjalan ? lencanaStat('nanti', 'Belum waktunya') : lencanaStat('belum', 'Belum ditransfer'));
      var tanggal = ok && b.dibayar_tgl ? tgl(b.dibayar_tgl) : '';
      var rapat = rapatGuru(g.email), gabung = !ok && h.total && rapat.jumlah, tambahan = tambahanGuru(g, rapat, ok);
      no++;
      return '<tr class="' + (ok ? 'lunas' : '') + (!h.total && !rapat.jumlah ? ' nol' : '') + (tambahan ? ' ada-tambahan' : '') + '"><td class="k-no" data-label="No">' + no + '</td><td class="k-nama" data-label="Nama">' + esc(g.nama) +
        '<small class="kg-meta">' + esc([n + ' peserta', jk, g.skema ? 'skema ' + g.skema : ''].filter(Boolean).join(' · ')) + '</small></td>' +
        '<td class="k-kat" data-label="Kategori">' + (jk || '—') + '</td>' +
        '<td class="k-skema" data-label="Skema">' + (g.skema ? '<span class="kg-skema ' + esc(g.skema) + '">' + (g.skema === 'baru' ? 'Baru' : 'Lama') + '</span>' : '—') + '</td>' +
        '<td class="k-n k-peserta" data-label="Peserta">' + n + '</td><td class="k-n k-total" data-label="Total gaji">Rp' + rp(h.total) + '</td>' +
        rekCell(g.email, g.nama) +
        '<td class="k-stat" data-label="Status penyaluran">' + stat + (tanggal ? '<small class="kg-tgl">' + esc(tanggal) + '</small>' : '') +
        '<span class="kg-aksi-baris">' + (h.total ? tombolBayar('data-bayar', g.email, ok, false, gabung ? 'Tandai sudah ditransfer Rp' + rp(h.total + rapat.jumlah) + ' (gaji + rapat)' : '') : '') + tombolBukti(g) +
        (ok && h.kurang ? '<button type="button" class="kg-mini" data-ke-koreksi>Lihat di Koreksi</button>' : '') + '</span></td>' +
        '<td class="k-tgl" data-label="Tanggal">' + (tanggal ? esc(tanggal) : '—') + '</td></tr>' +
        (tambahan ? '<tr class="kg-tambahan"><td class="k-no"></td><td colspan="9">' + tambahan + '</td></tr>' : '');
    }).join('') || '<tr><td colspan="10">' + (MK.length ? 'Tidak ada pengajar yang cocok.' : 'Belum ada pengajar di periode ini.') + '</td></tr>';
    gambarKurang();
  }
  /* Sudah ditransfer tetapi jumlahnya kurang dari hitungan sekarang: tampil di tab Koreksi sampai dilunasi. */
  function daftarKurang() {
    return MK.filter(function (g) {
      var h = hitungBayar(g);
      return h.ok && h.kurang && !KR.some(function (k) { return k.status === 'diajukan' && (k.kategori === 'murid_kurang' || k.kategori === 'tarif_salah') && k.email === g.email && k.periode === PER.periode && k.gelombang === PER.gelombang; });
    });
  }
  function gambarKurang() {
    var d = PER && MK.length ? daftarKurang() : [];
    $('kgKurang').innerHTML = d.map(function (g) {
      var h = hitungBayar(g);
      return '<article class="kg-kr diajukan"><header><div><b>' + esc(g.nama) + '</b><small>' + esc(PER.periode + ' · ' + PER.gelombang) + ' · terhitung otomatis</small></div><span class="kg-kr-tag">Kurang transfer</span></header>' +
        '<p class="kg-kr-nom">Kurang Rp' + rp(h.kurang) + '</p><p>Sudah ditransfer Rp' + rp(h.dibayar) + ' dari Rp' + rp(h.total) + '.</p>' +
        (((g.data || {}).koreksi || []).some(function (k) { return k.cek_ulang; }) ? '<p class="kg-awas">Periode ini punya koreksi yang sudah ikut dibayar. Cocokkan nama muridnya dulu supaya tidak dobel.</p>' : '') +
        '<div class="kg-kr-aksi"><button type="button" class="kg-pri" data-kurang="' + esc(g.email) + '">Sudah ditransfer: unggah bukti</button></div></article>';
    }).join('');
    lencanaKr();
  }
  $('kgKurang').addEventListener('click', function (e) {
    var t = e.target.closest('[data-kurang]'); if (!t || SIBUK) return;
    var g = MK.filter(function (x) { return x.email === t.getAttribute('data-kurang'); })[0]; if (!g) return;
    var h = hitungBayar(g), per = PER;
    t.disabled = true;
    rpc('keu_koreksi_catat', { p_email: g.email, p_periode: per.periode, p_gel: per.gelombang, p_kategori: 'murid_kurang', p_selisih: h.kurang,
      p_alasan: 'Sudah ditransfer Rp' + rp(h.dibayar) + ', hitungan sekarang Rp' + rp(h.total) + '.' })
      .then(function (id) { pesan(''); muatKr(); bukaUnggah({ email: g.email, nama: g.nama, periode: per.periode, gelombang: per.gelombang, koreksi: id }); })
      .catch(function (er) { t.disabled = false; pesan(er.message, true); });
  });
  $('kgMkBody').addEventListener('click', function (e) { if (e.target.closest('[data-ke-koreksi]')) document.querySelector('.kg-tabs [data-t="kr"]').click(); });
  $('kgMkBody').addEventListener('click', function (e) {
    var c = e.target.closest('[data-bayar], [data-rapat-bayar], [data-rapat-batal]'); if (!c) return;
    var email = c.getAttribute('data-bayar') || c.getAttribute('data-rapat-bayar') || c.getAttribute('data-rapat-batal');
    var g = daftarGuru().filter(function (x) { return x.email === email; })[0]; if (!g) return;
    if (SIBUK_BAYAR) return;
    var rapat = rapatGuru(email), jalan;
    if (c.hasAttribute('data-bayar')) {
      var ok = c.getAttribute('data-ok') === '1', gabung = !ok && rapat.jumlah, r = REK[email];
      if (ok && rapat.lunas.length && !window.confirm('Ini hanya membatalkan tanda GAJI. Bonus rapat yang sudah ditandai tetap tercatat; batalkan sendiri di "Rapat sudah ditransfer" bila perlu. Lanjutkan?')) return;
      if (gabung ? !window.confirm('Tandai ' + g.nama + ' sudah ditransfer Rp' + rp(g.data.total + rapat.jumlah) + ' (gaji Rp' + rp(g.data.total) + ' + rapat Rp' + rp(rapat.jumlah) + ')' + (r ? ' ke ' + r.bank + ' ' + r.no_rek : '') + '?') : !yakin(ok, g.nama, g.data.total, email)) return;
      jalan = function () {
        return rpc('admin_mukafaah_bayar', { p_email: email, p_periode: PER.periode, p_gel: PER.gelombang, p_status: ok ? 'dijadwalkan' : 'lunas', p_jumlah: g.data.total, p_tgl: ok ? null : hariIni(), p_catatan: null })
          .then(function () { return gabung ? bayarRapat(email, rapat.tunggu, hariIni()).catch(function (e) { throw new Error('Gaji sudah tercatat. ' + e.message); }) : null; });
      };
    } else if (c.hasAttribute('data-rapat-bayar')) {
      if (!yakin(false, g.nama + ' (bonus rapat)', rapat.jumlah, email)) return;
      jalan = function () { return bayarRapat(email, rapat.tunggu, hariIni()); };
    } else {
      if (!window.confirm('Batalkan tanda "sudah ditransfer" bonus rapat ' + g.nama + '?')) return;
      jalan = function () { return bayarRapat(email, [{ id: Number(c.getAttribute('data-id')) }], null); };
    }
    SIBUK_BAYAR = true; c.disabled = true;
    var selesai = function () { SIBUK_BAYAR = false; };
    jalan().then(function () { pesan(''); return muatMk(); }).catch(function (er) { pesan(er.message, true); window.scrollTo(0, 0); return muatMk(); }).then(selesai, selesai);
  });

  /* ---------- Bukti transfer ---------- */
  function buktiGuru(email) { return BK.filter(function (b) { return b.email === email && !b.koreksi_id; }); }
  function tombolBukti(g) {
    var n = buktiGuru(g.email).length;
    return '<span class="kg-bukti-aksi">' + (n ? '<button type="button" class="kg-mini" data-lihat="' + esc(g.email) + '">Lihat bukti (' + n + ')</button>' : '') +
      ((g.data || {}).total ? '<button type="button" class="kg-mini" data-unggah="' + esc(g.email) + '">+ Bukti</button>' : '') + '</span>';
  }
  function tautan(paths) {
    if (!paths.length) return Promise.resolve({});
    return sb.storage.from('bukti-gaji').createSignedUrls(paths, 3600).then(function (r) {
      var m = {}; (r.data || []).forEach(function (x) { if (x.signedUrl) m[x.path] = x.signedUrl; }); return m;
    });
  }
  function gambarBukti(url, path) {
    if (!url) return '<span class="kg-file">Berkas tidak bisa dibuka</span>';
    return '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + (/\.pdf$/i.test(path) ? '<span class="kg-file">PDF</span>' : '<img src="' + esc(url) + '" alt="Bukti transfer" loading="lazy">') + '</a>';
  }
  function bukaLihat(email) {
    var g = MK.filter(function (x) { return x.email === email; })[0], daftar = buktiGuru(email);
    tautan(daftar.map(function (b) { return b.path; })).then(function (u) {
      $('kgLihatJudul').textContent = 'Bukti transfer ' + (g ? g.nama : '') + ' · ' + PER.periode + ' ' + PER.gelombang;
      $('kgLihatIsi').innerHTML = daftar.map(function (b) { return '<figure>' + gambarBukti(u[b.path], b.path) + '<button type="button" class="kg-mini" data-hapus="' + b.id + '">Hapus</button></figure>'; }).join('');
      $('kgLihat').showModal();
    });
  }
  $('kgLihatTutup').addEventListener('click', function () { $('kgLihat').close(); });
  function hapusBukti(t) {
    if (!window.confirm('Hapus bukti ini? Pengajar tidak bisa melihatnya lagi.')) return;
    t.disabled = true;
    rpc('keu_bukti_hapus', { p_id: Number(t.getAttribute('data-hapus')) }).then(function (path) { return path ? sb.storage.from('bukti-gaji').remove([path]) : null; })
      .then(function (r) {
        if (r && r.error) throw new Error('Bukti sudah dilepas dari akun pengajar, tetapi berkasnya gagal dihapus: ' + r.error.message);
        pesan('');
      }).catch(function (er) { pesan(er.message, true); }).then(function () { $('kgLihat').close(); muatMk(); muatKr(); });
  }
  $('kgLihatIsi').addEventListener('click', function (e) { var t = e.target.closest('[data-hapus]'); if (t) hapusBukti(t); });

  /* Tebakan pengajar dari nama berkas. Hanya dipakai bila tepat satu nama cocok; selebihnya dipilih manual. */
  function tebak(namaBerkas, daftar) {
    var f = namaBerkas.toLowerCase().replace(/[^a-z]+/g, ' '), cocok = [], terbaik = 0;
    daftar.forEach(function (g) {
      var n = String(g.nama || '').toLowerCase().replace(/ustadzah|ustadz/g, '').split(/[^a-z]+/).filter(function (w) { return w.length >= 4 && f.indexOf(w) !== -1; }).length;
      if (n > terbaik) { terbaik = n; cocok = [g.email]; } else if (n && n === terbaik) cocok.push(g.email);
    });
    return cocok.length === 1 ? cocok[0] : '';
  }
  /* opsi: {email, nama, periode, gelombang, koreksi}. Tanpa email = unggah massal, pengajar dipilih per berkas. */
  function bukaUnggah(opsi) {
    if (SIBUK) return;
    UP = { opsi: opsi, berkas: [] };
    var massal = !opsi.email;
    $('kgUpJudul').textContent = (massal ? 'Unggah semua bukti transfer' : 'Bukti transfer ' + opsi.nama) + ' · ' + opsi.periode + ' ' + opsi.gelombang;
    $('kgUpKet').textContent = massal ? 'Pilih semua tangkapan layar sekaligus, lalu cocokkan tiap gambar dengan pengajarnya. Setiap pengajar hanya melihat bukti miliknya.' : 'Pilih tangkapan layar atau PDF bukti transfer.';
    $('kgUpTandaiBaris').hidden = !!opsi.koreksi;
    var adaRapat = !opsi.koreksi && daftarGuru().some(function (g) { return (massal || g.email === opsi.email) && rapatGuru(g.email).jumlah; });
    if (adaRapat) $('kgUpKet').textContent += ' PERHATIAN: centang di bawah hanya menandai GAJI. Kalau bonus rapat ikut ditransfer, tandai juga rapatnya di bawah nama guru.';
    $('kgUpFile').value = ''; $('kgUpInfo').textContent = ''; $('kgUpList').innerHTML = ''; $('kgUpKirim').disabled = true; $('kgUpKirim').textContent = 'Kirim';
    $('kgUp').showModal();
  }
  function cekSiap() {
    var n = UP.berkas.length, kosong = UP.berkas.filter(function (b) { return !b.email; }).length;
    $('kgUpKirim').disabled = SIBUK || !n || !!kosong;
    $('kgUpKirim').textContent = n ? 'Kirim ' + n + ' bukti' : 'Kirim';
    $('kgUpInfo').textContent = kosong ? kosong + ' gambar belum dipilih pengajarnya.' : '';
  }
  function gambarUnggah() {
    var daftar = MK.filter(function (g) { return (g.data || {}).total; });
    $('kgUpList').innerHTML = UP.berkas.map(function (b, i) {
      var pilih = UP.opsi.email ? '<b>' + esc(UP.opsi.nama) + '</b>' : '<select data-i="' + i + '" aria-label="Pengajar"><option value="">Pilih pengajar…</option>' + daftar.map(function (g) {
        var r = REK[g.email];
        return '<option value="' + esc(g.email) + '"' + (g.email === b.email ? ' selected' : '') + '>' + esc(g.nama + ' · Rp' + rp(g.data.total) + (r ? ' · ' + r.bank + ' ' + String(r.no_rek).slice(-4) : '')) + '</option>';
      }).join('') + '</select>';
      return '<div class="kg-up-item">' + (b.file.type === 'application/pdf' ? '<span class="kg-file">PDF</span>' : '<img src="' + b.url + '" alt="">') +
        '<div><small>' + esc(b.file.name) + '</small>' + pilih + '</div><button type="button" class="kg-mini" data-buang="' + i + '">Buang</button></div>';
    }).join('');
    cekSiap();
  }
  $('kgUpFile').addEventListener('change', function () {
    var tolak = 0;
    Array.prototype.forEach.call(this.files || [], function (f) {
      if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.type) || f.size > 6 * 1048576 || UP.berkas.length >= 80) { tolak++; return; }
      UP.berkas.push({ file: f, url: URL.createObjectURL(f), email: UP.opsi.email || tebak(f.name, MK.filter(function (g) { return (g.data || {}).total; })) });
    });
    this.value = ''; gambarUnggah();
    if (tolak) $('kgUpInfo').textContent = tolak + ' berkas dilewati (hanya JPG, PNG, WEBP, atau PDF, maksimal 6 MB).';
  });
  $('kgUpList').addEventListener('change', function (e) { var s = e.target.closest('select[data-i]'); if (s) { UP.berkas[+s.getAttribute('data-i')].email = s.value; cekSiap(); } });
  $('kgUpList').addEventListener('click', function (e) { var t = e.target.closest('[data-buang]'); if (t) { UP.berkas.splice(+t.getAttribute('data-buang'), 1); gambarUnggah(); } });
  $('kgUpBatal').addEventListener('click', function () { $('kgUp').close(); });
  /* Selama mengunggah, seluruh isi dialog terkunci dan tombol Escape diabaikan. */
  function kunci(ya) {
    SIBUK = ya;
    Array.prototype.forEach.call($('kgUpForm').querySelectorAll('input, select, button'), function (x) { x.disabled = ya; });
  }
  $('kgUp').addEventListener('cancel', function (e) { if (SIBUK) e.preventDefault(); });
  function idAcak() { return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2); }
  $('kgUpForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (SIBUK) return;
    var totalLayar = {}; MK.forEach(function (g) { totalLayar[g.email] = (g.data || {}).total; });
    var o = UP.opsi, berkas = UP.berkas.slice(), naik = [], items = [], tandai = !o.koreksi && $('kgUpTandai').checked, dikirim = false;
    var tombol = $('kgUpKirim'); kunci(true);
    var ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
    berkas.reduce(function (p, b, i) {
      return p.then(function () {
        tombol.textContent = 'Mengunggah ' + (i + 1) + '/' + berkas.length + '…';
        var path = o.periode + '-' + o.gelombang + '/' + idAcak() + '.' + ext[b.file.type];
        return sb.storage.from('bukti-gaji').upload(path, b.file, { contentType: b.file.type }).then(function (r) {
          if (r.error) throw new Error(r.error.message);
          naik.push(path); items.push({ email: b.email, periode: o.periode, gelombang: o.gelombang, path: path, koreksi_id: o.koreksi || null, total: totalLayar[b.email] });
        });
      });
    }, Promise.resolve()).then(function () {
      dikirim = true;
      return sb.rpc('keu_bukti_simpan', { p_items: items, p_tandai: tandai }).then(function (r) {
        if (!r.error) return;
        var er = new Error(r.error.message); er.ditolak = !!r.error.code; throw er;
      });
    }).then(function () {
      kunci(false); $('kgUp').close(); pesan(items.length + ' bukti terkirim ke akun pengajar.'); muatMk(); muatKr();
    }).catch(function (er) {
      kunci(false);
      /* Berkas hanya dihapus bila pasti tidak tersimpan. Bila jawaban server hilang di jalan, berkas dibiarkan. */
      if (dikirim && !er.ditolak) { $('kgUp').close(); pesan('Sambungan terputus. Periksa dulu apakah buktinya sudah masuk sebelum mengunggah lagi.', true); muatMk(); muatKr(); return; }
      if (naik.length) sb.storage.from('bukti-gaji').remove(naik);
      cekSiap(); $('kgUpInfo').textContent = er.message; muatMk();
    });
  });
  $('kgUpSemua').addEventListener('click', function () { if (PER) bukaUnggah({ periode: PER.periode, gelombang: PER.gelombang }); });
  $('kgMkBody').addEventListener('click', function (e) {
    var l = e.target.closest('[data-lihat]'); if (l) { bukaLihat(l.getAttribute('data-lihat')); return; }
    var u = e.target.closest('[data-unggah]'); if (!u) return;
    var g = MK.filter(function (x) { return x.email === u.getAttribute('data-unggah'); })[0];
    if (g) bukaUnggah({ email: g.email, nama: g.nama, periode: PER.periode, gelombang: PER.gelombang });
  });

  /* ---------- Koreksi gaji ---------- */
  function angkaRp(s) { return parseInt(String(s).trim().replace(/[.,]\d{1,2}$/, '').replace(/\D/g, ''), 10); }
  function lencanaKr() { var n = KR.concat(KB).filter(function (k) { return k.status === 'diajukan'; }).length + (PER && MK.length ? daftarKurang().length : 0), l = $('kgLencanaKr'); l.hidden = !n; l.textContent = String(n); }
  function muatKr() {
    muatKb();
    rpc('keu_koreksi_daftar').then(function (r) {
      KR = r || []; lencanaKr(); if (PER && MK.length) gambarMk();
      var paths = []; KR.forEach(function (k) { (k.bukti || []).forEach(function (b) { paths.push(b.path); }); });
      return tautan(paths).then(gambarKr);
    }).catch(function (e) { $('kgKrDaftar').innerHTML = '<p class="kg-kosong">' + esc(e.message) + '</p>'; });
  }
  function gambarKr(u) {
    var urut = [], per = {};
    KR.forEach(function (k) { if (!per[k.email]) { per[k.email] = []; urut.push(k.email); } per[k.email].push(k); });
    var menunggu = function (e) { return per[e].some(function (k) { return k.status === 'diajukan'; }) ? 0 : 1; };
    urut.sort(function (a, b) { return menunggu(a) - menunggu(b); });
    $('kgKrDaftar').innerHTML = urut.map(function (email) {
      return '<article class="kg-kr ' + (!menunggu(email) ? 'diajukan' : per[email].some(function (k) { return /^(dibayar|disetujui|diperbaiki)$/.test(k.status); }) ? 'dibayar' : 'ditolak') + '"><header><div><b>' + esc(per[email][0].nama) + '</b></div></header>' + per[email].map(function (k) {
        var buka = k.status === 'diajukan', lb = { diajukan: 'Menunggu', dibayar: 'Sudah ditransfer', disetujui: 'Di-ACC, masuk total', diperbaiki: 'Data dibetulkan' }[k.status] || 'Dijawab, tidak dibayar';
        return '<div class="kg-kr-satu ' + esc(k.status) + '"><header><small>' + esc(k.periode + ' · ' + k.gelombang + ' · ' + (KATEGORI[k.kategori] || k.kategori)) + ' · ' + esc(waktuRelatif(k.dibuat_at)) + (k.sendiri ? '' : ' · dicatat admin') + '</small><span class="kg-kr-tag">' + lb + '</span></header>' +
          (buka ? '<p class="kg-kr-periode">' + (k.kategori === 'belum_masuk' ? (k.lunas ? 'Gaji periode ini sudah ditandai ditransfer. Cek mutasi rekening, lalu jawab pengajarnya.' : 'Gaji periode ini memang belum ditandai ditransfer. Transfer dari tab Pengajar, lalu jawab pengajarnya.') : k.lunas ? 'Periode ini sudah ditransfer: selisihnya ditransfer tersendiri, dengan bukti.' : otomatis(k) ? 'Selisih ini dihitung dari data murid, jadi sudah ada di total. Tidak perlu di-ACC.' : 'Periode ini belum ditransfer: cukup ACC, nominalnya masuk total.') + '</p>' : '') +
          (k.selisih ? '<p class="kg-kr-nom">' + (k.status === 'disetujui' ? 'Ditambahkan' : 'Kurang') + ' Rp' + rp(k.selisih) + (k.status === 'disetujui' && k.diminta && k.diminta !== k.selisih ? ' <small>(diminta Rp' + rp(k.diminta) + ')</small>' : '') + '</p>' : '') + '<p>' + (k.murid ? '<b>' + esc(k.murid) + '</b>. ' : '') + esc(k.alasan) + '</p>' +
          (k.jawaban ? '<p class="kg-kr-jawab">Jawaban: ' + esc(k.jawaban) + '</p>' : '') +
          ((k.bukti || []).length ? '<div class="kg-thumbs">' + k.bukti.map(function (b) { return '<figure>' + gambarBukti(u[b.path], b.path) + '<button type="button" class="kg-mini" data-hapus="' + b.id + '">Hapus</button></figure>'; }).join('') + '</div>' : '') +
          (buka ? '<div class="kg-kr-aksi">' + (k.kategori === 'belum_masuk' ? '' : k.lunas ? '<button type="button" class="kg-pri" data-kr-bayar="' + k.id + '">Sudah ditransfer: unggah bukti</button>'
            : (otomatis(k) ? '' : '<button type="button" class="kg-pri" data-kr-acc="' + k.id + '">ACC, masukkan ke total</button>') + '<button type="button" class="kg-sek" data-kr-data="' + k.id + '">Data murid sudah dibetulkan</button>') +
            '<button type="button" class="kg-sek" data-kr-tolak="' + k.id + '">' + (k.kategori === 'belum_masuk' ? 'Jawab' : 'Tidak dibayar') + '</button></div>' : '') +
          (k.status === 'disetujui' && !k.lunas ? '<div class="kg-kr-aksi"><button type="button" class="kg-sek" data-kr-tarik="' + k.id + '">Batalkan ACC</button></div>' : '') +
          '</div>';
      }).join('') + '</article>';
    }).join('') || '<p class="kg-sub">Belum ada koreksi yang diajukan.</p>';
  }
  /* ---------- Pengembalian kelebihan dana dari pengajar ---------- */
  var KB = [];
  function muatKb() {
    var wadah = $('kgKbDaftar'); if (!wadah) return;
    rpc('keu_kembali_daftar').then(function (r) {
      KB = r || []; lencanaKr();
      return tautan(KB.map(function (x) { return x.path; })).then(function (u) {
        wadah.innerHTML = KB.map(function (k) {
          var buka = k.status === 'diajukan', lb = buka ? 'Cek mutasi' : (k.status === 'diterima' ? 'Diterima' : 'Belum cocok');
          return '<article class="kg-kr ' + (buka ? 'diajukan' : esc(k.status)) + '"><header><div><b>' + esc(k.nama) + '</b><small>' + esc(k.periode + ' · ' + k.gelombang) + ' · ' + esc(waktuRelatif(k.dibuat_at)) + '</small></div><span class="kg-kr-tag">' + lb + '</span></header>' +
            '<p class="kg-kr-nom">Dikembalikan Rp' + rp(k.jumlah) + '</p><p>' + esc(k.alasan) + '</p>' + (k.jawaban ? '<p class="kg-kr-jawab">Jawaban: ' + esc(k.jawaban) + '</p>' : '') +
            '<div class="kg-thumbs"><figure>' + gambarBukti(u[k.path], k.path) + '</figure></div>' +
            (buka ? '<div class="kg-kr-aksi"><button type="button" class="kg-pri" data-kb="' + k.id + '" data-s="diterima">Uang sudah masuk</button><button type="button" class="kg-sek" data-kb="' + k.id + '" data-s="ditolak">Belum cocok</button></div>' : '') + '</article>';
        }).join('') || '<p class="kg-sub">Belum ada pengembalian.</p>';
        $('kgKbBagian').hidden = false;
      });
    }).catch(function () { $('kgKbBagian').hidden = true; /* fitur belum dipasang di database */ });
  }
  $('kgKbDaftar').addEventListener('click', function (e) {
    var b = e.target.closest('[data-kb]'); if (!b) return;
    var status = b.getAttribute('data-s'), alasan = null;
    if (status === 'diterima' && !window.confirm('Sudah dicek di mutasi rekening bahwa uangnya benar masuk?')) return;
    if (status === 'ditolak') { alasan = window.prompt('Apa yang belum cocok (akan dibaca pengajar):', ''); if (alasan === null) return; }
    b.disabled = true;
    rpc('keu_kembali_selesai', { p_id: Number(b.getAttribute('data-kb')), p_status: status, p_jawaban: alasan }).then(function () { pesan(''); muatKb(); }).catch(function (er) { b.disabled = false; pesan(er.message, true); });
  });
  $('kgKrDaftar').addEventListener('click', function (e) {
    var h = e.target.closest('[data-hapus]'); if (h) { hapusBukti(h); return; }
    var a = e.target.closest('[data-kr-acc],[data-kr-data],[data-kr-tarik]');
    if (a) { aksiBelumLunas(a); return; }
    var b = e.target.closest('[data-kr-bayar]'), t = e.target.closest('[data-kr-tolak]'); if (!b && !t) return;
    var id = Number((b || t).getAttribute(b ? 'data-kr-bayar' : 'data-kr-tolak')), k = KR.filter(function (x) { return x.id === id; })[0]; if (!k) return;
    if (b) { bukaUnggah({ email: k.email, nama: k.nama, periode: k.periode, gelombang: k.gelombang, koreksi: k.id }); return; }
    var alasan = window.prompt(k.kategori === 'belum_masuk' ? 'Jawaban untuk pengajar:' : 'Alasan tidak dibayar (akan dibaca pengajar):', '');
    if (alasan === null) return;
    rpc('keu_koreksi_selesai', { p_id: id, p_status: 'ditolak', p_jawaban: alasan }).then(function () { pesan(''); muatKr(); }).catch(function (er) { pesan(er.message, true); });
  });
  /* Selisih yang dicatat sistem dari data murid (tanpa nama murid): sudah terhitung di total. */
  function otomatis(k) { return k.kategori === 'murid_kurang' && !k.murid && !k.sendiri; }
  /* Periode yang belum ditransfer: ACC (nominal masuk total), data murid dibetulkan, atau ACC ditarik. Tanpa bukti transfer. */
  var ACC = null, ACC_KIRIM = false;
  function setelahKoreksi() { pesan(''); return Promise.all([muatKr(), muatMk()]); }
  function aksiBelumLunas(a) {
    var id = Number(a.getAttribute('data-kr-acc') || a.getAttribute('data-kr-data') || a.getAttribute('data-kr-tarik'));
    var k = KR.filter(function (x) { return x.id === id; })[0]; if (!k) return;
    if (a.hasAttribute('data-kr-acc')) { bukaAcc(k); return; }
    var jawab = null;
    if (a.hasAttribute('data-kr-data')) {
      jawab = window.prompt('Apa yang sudah dibetulkan (akan dibaca pengajar)? Pakai ini hanya bila total ' + k.nama + ' memang sudah berubah.', '');
      if (jawab === null) return;
    } else if (!window.confirm('Batalkan ACC Rp' + rp(k.selisih) + ' untuk ' + k.nama + '? Nominalnya keluar lagi dari total.')) return;
    a.disabled = true;
    rpc('keu_koreksi_selesai', { p_id: id, p_status: jawab === null ? 'diajukan' : 'diperbaiki', p_jawaban: jawab }).then(setelahKoreksi).catch(function (er) { a.disabled = false; pesan(er.message, true); });
  }
  function bukaAcc(k) {
    var f = $('kgAccForm'), h = k.hitung || {}, r = h.rincian || [], acc = h.koreksi || [], rapat = k.kategori === 'bonus' ? rapatGuru(k.email) : null;
    var ada = k.murid && r.concat(acc.map(function (x) { return { nama: x.murid }; })).some(function (x) { return namaMirip(x.nama, k.murid); });
    var rapatGagal = k.kategori === 'bonus' && RP_GAGAL;
    ACC = k; ACC.tahan = rapatGagal; f.reset();
    $('kgAccJudul').textContent = 'ACC koreksi · ' + k.nama;
    $('kgAccIsi').innerHTML = '<p class="kg-cat">' + esc(k.periode + ' ' + k.gelombang) + ' · ' + (k.murid ? '<b>' + esc(k.murid) + '</b>. ' : '') + esc(k.alasan) + '</p>' + (ada ? '<p class="kg-awas" role="alert">' + esc(k.murid) + ' sudah ada di daftar di bawah. Cek dulu sebelum ACC.</p>' : '') + (rapatGagal ? '<p class="kg-awas" role="alert">Daftar bonus rapat gagal dimuat, jadi belum bisa dicek apakah bonusnya dobel. Muat ulang halaman dulu.</p>' : '') + '<p class="kg-acc-judul">Yang sudah terhitung sekarang</p><ul class="kg-acc">' +
      r.map(function (x) { return '<li><span>' + esc(x.nama) + '</span><b>Rp' + rp(x.tarif) + '</b></li>'; }).join('') +
      acc.map(function (x) { return '<li><span>' + (x.murid ? esc(x.murid) + ' (koreksi di-ACC)' : 'Koreksi di-ACC: ' + esc(KATEGORI[x.kategori] || x.kategori)) + '</span><b>Rp' + rp(x.jumlah) + '</b></li>'; }).join('') +
      (rapat ? [['tunggu', 'menunggu transfer'], ['nanti', 'ikut transfer berikutnya'], ['antre', 'menunggu persetujuan'], ['lunas', 'sudah ditransfer']].map(function (j) { return rapat[j[0]].map(function (x) { return '<li><span>Bonus rapat ' + esc(tgl(x.tanggal)) + ' (' + j[1] + ', di luar total)</span><b>Rp' + rp(x.tarif) + '</b></li>'; }).join(''); }).join('') : '') + '</ul>' +
      '<p class="kg-cat">Kalau murid atau nominal yang diminta sudah ada di daftar ini, jangan di-ACC lagi supaya tidak terhitung dua kali.</p>';
    f.selisih.value = k.selisih ? rp(k.selisih) : '';
    $('kgAccInfo').textContent = ''; hitungAcc();
    $('kgAccDlg').showModal();
  }
  function hitungAcc() {
    var n = angkaRp($('kgAccForm').selisih.value), t = Number((ACC.hitung || {}).total || 0);
    $('kgAccTotal').textContent = 'Total Rp' + rp(t) + (n > 0 ? ' → Rp' + rp(t + n) : '');
    $('kgAccKirim').disabled = !(n > 0) || !!ACC.tahan;
  }
  $('kgAccForm').selisih.addEventListener('input', function () { $('kgAccInfo').textContent = ''; hitungAcc(); });
  $('kgKrForm').addEventListener('input', function () { $('kgKrInfo').textContent = ''; });
  $('kgAccBatal').addEventListener('click', function () { $('kgAccDlg').close(); });
  $('kgAccForm').addEventListener('submit', function (e) {
    e.preventDefault(); if (ACC_KIRIM) return;
    ACC_KIRIM = true; $('kgAccKirim').disabled = true;
    rpc('keu_koreksi_acc', { p_id: ACC.id, p_selisih: angkaRp(e.target.selisih.value), p_total: Number((ACC.hitung || {}).total || 0), p_jawaban: e.target.catatan.value.trim() || null })
      .then(function () { $('kgAccDlg').close(); return setelahKoreksi(); }, function (er) { $('kgAccInfo').textContent = er.message; hitungAcc(); })
      .then(function () { ACC_KIRIM = false; });
  });
  $('kgKrCatat').addEventListener('click', function () {
    if (!PER) return;
    var f = $('kgKrForm'); f.reset();
    $('kgKrJudul').textContent = 'Catat koreksi · ' + PER.periode + ' ' + PER.gelombang;
    f.email.innerHTML = '<option value="">Pilih pengajar…</option>' + MK.map(function (g) { return '<option value="' + esc(g.email) + '">' + esc(g.nama) + '</option>'; }).join('');
    f.kategori.innerHTML = Object.keys(KATEGORI).map(function (x) { return '<option value="' + x + '">' + esc(KATEGORI[x]) + '</option>'; }).join('');
    $('kgKrInfo').textContent = ''; kolomKr();
    $('kgKrDlg').showModal();
  });
  function kolomKr() { var f = $('kgKrForm'), k = f.kategori.value === 'murid_kurang'; $('kgKrMurid').hidden = !k; $('kgKrNom').textContent = k ? 'Berapa yang harus dibayar (Rp)' : 'Kurang berapa (Rp, boleh kosong)'; f.alasan.required = !k; f.alasan.minLength = k ? 0 : 5; }
  $('kgKrForm').kategori.addEventListener('change', kolomKr);
  $('kgKrBatal').addEventListener('click', function () { $('kgKrDlg').close(); });
  $('kgKrForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    var n = angkaRp(f.selisih.value), kurang = f.kategori.value === 'murid_kurang';
    if (kurang && (f.murid.value.trim().length < 3 || !(n > 0))) { $('kgKrInfo').textContent = 'Isi nama lengkap murid dan berapa yang harus dibayar.'; return; }
    rpc('keu_koreksi_catat', { p_email: f.email.value, p_periode: PER.periode, p_gel: PER.gelombang, p_kategori: f.kategori.value, p_selisih: n > 0 ? n : null, p_alasan: f.alasan.value, p_nama: kurang ? f.murid.value.trim() : null })
      .then(function () { $('kgKrDlg').close(); muatKr(); }).catch(function (er) { $('kgKrInfo').textContent = er.message; });
  });

  /* ---------- Tim: satu orang satu kartu (gaji bulan terpilih, bonus, catatan) ---------- */
  var PERAN = { aftersales: 'After Sales', dealmaker: 'Deal Maker', hrd: 'HRD', koordinator: 'Koordinator', medsos: 'Media Sosial', lainnya: 'Lainnya' };
  var BN = [], BN_URL = {}, BN_PILIH = null, BN_KIRIM = false;
  function siklusTeks(b) { return tgl(b.mulai) + ' – ' + tgl(b.akhir); }
  function namaBulan(s) { return new Date(s + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }); }
  /* Dua sumber terpisah: satu gagal, yang lain tetap tampil (dengan peringatan). */
  function muatBonus() {
    var gagal = false, ambil = function (n) { return rpc(n).then(function (r) { return Array.isArray(r) ? r : []; }, function () { gagal = true; return []; }); };
    return Promise.all([ambil('keu_bonus_daftar'), ambil('keu_bonus_dm_daftar')]).then(function (r) { BN_GAGAL = gagal; return r[0].concat(r[1]); });
  }
  function muatGj() {
    if (!BULAN) return;
    var bulan = BULAN;
    if (bulan !== BULAN_DATA) $('kgTimDaftar').innerHTML = '<p class="kg-sub">Memuat…</p>';
    return Promise.all([rpc('keu_gaji_daftar', { p_bulan: bulan }), rpc('keu_rekening_daftar'), muatBonus()]).then(function (x) {
      if (bulan !== BULAN) return; /* bulan sudah diganti; jawaban lama dibuang */
      BULAN_DATA = bulan; GJ = x[0] || []; REK = x[1] || {}; BN = x[2] || [];
      var paths = [].concat.apply([], BN.map(function (s) { return s.bonus.map(function (b) { return b.path; }); })).concat(GJ.map(function (s) { return s.bayar && s.bayar.path; })).filter(Boolean);
      return tautan(paths).then(function (u) { BN_URL = u; gambarGj(); });
    }).catch(function (e) { $('kgTimDaftar').innerHTML = '<p class="kg-kosong">' + esc(e.message) + '</p>'; });
  }
  function bonusOrang(email) { var s = BN.filter(function (x) { return x.email === email; })[0]; return s ? s.bonus : []; }
  /* Deal Maker: rincian dari server (_dm_kompensasi). Tetap = bonus omset baru + 1% daftar ulang; magang/trial = fee per closing. */
  function rincianDm(b) {
    if (!b.tahap) return b.omset ? 'Omset peserta baru Rp' + rp(b.omset) : '';
    return 'Omset peserta baru Rp' + rp(b.baru) + ' · ' + (b.tahap === 'tetap' ? 'bonus Rp' + rp(b.target) + ' + 1% daftar ulang Rp' + rp(b.persen)
      : 'fee ' + Number(b.silver) + ' Silver, ' + Number(b.gold) + ' Gold, ' + Number(b.platinum) + ' Platinum');
  }
  function tanpaAsal(b) { return b.tahap === 'tetap' && b.tanpa_asal && b.tanpa_asal.total ? '. Belum termasuk ' + Number(b.tanpa_asal.total) + ' daftar ulang (Rp' + rp(b.tanpa_asal.nominal) + ') yang Deal Maker asalnya tidak tercatat' : ''; }
  function namaDm(b) { return b.tahap && b.tahap !== 'tetap' ? 'Fee closing' : 'Bonus'; }
  function bonusTunggu(b) { return !b.berjalan && !b.dibayar_tgl && b.jumlah > 0; }
  function item(judul, ket, nilai, kanan, kelas) {
    return '<div class="kg-item ' + (kelas || '') + '"><div class="kg-item-teks"><b>' + judul + '</b>' + (ket ? '<small>' + ket + '</small>' : '') + '</div>' +
      (nilai == null ? '' : '<span class="kg-item-nom">Rp' + rp(nilai) + '</span>') + (kanan ? '<div class="kg-item-aksi">' + kanan + '</div>' : '') + '</div>';
  }
  function barisRek(email, nama) {
    var r = REK[email], ubah = '<button type="button" class="kg-mini" data-rek="' + esc(email) + '" data-nama="' + esc(nama) + '">' + (r ? 'Ubah' : 'Isi rekening') + '</button>';
    return '<p class="kg-orang-rek">' + (r ? '<span>' + esc(r.bank) + '</span> <span class="kg-no">' + esc(r.no_rek) + '</span><button type="button" class="kg-salin" data-salin="' + esc(String(r.no_rek).replace(/[^0-9]/g, '')) + '">Salin</button>' : '<span class="kg-kosong">Rekening kosong</span>') + ubah + '</p>';
  }
  /* Gaji: transfer dicatat bersama buktinya. Yang sudah ditandai tanpa bukti masih bisa dilengkapi. */
  function aksiGaji(s, ok) {
    var p = ok && s.bayar.path, unggah = function (teks, kelas) { return '<button type="button" class="' + kelas + '" data-gj-bukti="' + esc(s.email) + '">' + teks + '</button>'; };
    if (!ok) return unggah('Transfer &amp; unggah bukti', 'kg-bayar');
    return (p ? (BN_URL[p] ? '<a class="kg-mini" href="' + esc(BN_URL[p]) + '" target="_blank" rel="noopener">Lihat bukti</a>' : '') : unggah('Unggah bukti', 'kg-mini')) + tombolBayar('data-gj', s.email, true);
  }
  function gambarGj() {
    var sudah = 0, belum = 0, jmlTunda = 0, BL = BULAN_DATA;
    var orang = GJ.map(function (s) {
      var by = s.bayar, ok = !!(by && by.status === 'lunas'), bonus = bonusOrang(s.email), tunggu = (s.gaji && !ok) ? s.gaji : 0;
      if (ok) sudah += Number(by.jumlah != null ? by.jumlah : s.gaji) || 0;
      bonus.forEach(function (b) {
        if (bonusTunggu(b)) { tunggu += b.jumlah; jmlTunda++; }
      });
      belum += tunggu;
      return { s: s, ok: ok, bonus: bonus, tunggu: tunggu };
    });
    orang.sort(function (a, b) { return (b.tunggu > 0) - (a.tunggu > 0) || !!b.s.gaji - !!a.s.gaji; });
    var l = $('kgLencanaGj'); l.hidden = !jmlTunda; l.textContent = String(jmlTunda);
    $('kgGjRekap').innerHTML = '<div class="belum"><small>Belum ditransfer (gaji bulan ini + semua bonus)</small><b>Rp' + rp(belum) + '</b></div><div class="ok"><small>Gaji bulan ini sudah ditransfer</small><b>Rp' + rp(sudah) + '</b></div>' +
      (BN_GAGAL ? '<p class="kg-rapat-total" role="alert"><b>Sebagian bonus gagal dimuat.</b> Muat ulang sebelum transfer.</p>' : '');
    $('kgTimDaftar').innerHTML = orang.map(function (o) {
      var s = o.s, isi = '', lama = '', catatan = '', tg = o.ok && s.bayar.dibayar_tgl ? ' ' + tgl(s.bayar.dibayar_tgl) : '';
      var atur = OWNER ? ' <button type="button" class="kg-mini" data-gaji="' + esc(s.email) + '">' + (s.gaji == null ? 'Atur gaji' : 'Ubah gaji') + '</button>' : '';
      if (s.gaji) isi += item('Gaji ' + namaBulan(BL), o.ok ? lencanaStat('lunas', 'Ditransfer' + esc(tg)) : (s.bayar && s.bayar.dibayar_tgl ? 'Jadwal transfer ' + esc(tgl(s.bayar.dibayar_tgl)) : ''), o.ok && s.bayar.jumlah != null ? s.bayar.jumlah : s.gaji, aksiGaji(s, o.ok) + atur);
      else isi += item('Gaji belum diatur', '', null, atur);
      if (BN.some(function (x) { return x.email === s.email && x.gagal; })) catatan += '<p class="kg-catatan" role="alert"><b>Bonus gagal dihitung.</b> Jangan transfer bonusnya dulu.</p>';
      o.bonus.forEach(function (b) {
        var dm = b.jenis === 'dm', kunci = ' data-email="' + esc(s.email) + '" data-mulai="' + esc(b.mulai) + '"';
        if (bonusTunggu(b)) isi += item((dm ? namaDm(b) : 'Bonus 1%') + ' · ' + esc(siklusTeks(b)), dm ? rincianDm(b) + tanpaAsal(b) : 'Omset Rp' + rp(b.omset), b.jumlah, '<button type="button" class="kg-bayar" data-bn-bayar' + kunci + '>Transfer &amp; unggah bukti</button>');
        else if (dm && b.berjalan) catatan += '<p class="kg-catatan">' + namaDm(b) + ' ' + esc(siklusTeks(b)) + ': sementara Rp' + rp(b.jumlah) + ', ditransfer setelah siklus selesai.</p>';
        else if (dm && !b.dibayar_tgl) catatan += '<p class="kg-catatan">' + namaDm(b) + ' ' + esc(siklusTeks(b)) + ': tidak ada yang cair. ' + rincianDm(b) + tanpaAsal(b) + '.</p>';
        else if (b.berjalan) catatan += '<p class="kg-catatan">' + (b.omset > b.batas
          ? 'Bonus ' + esc(siklusTeks(b)) + ': sementara Rp' + rp(b.jumlah) + ', ditransfer setelah siklus selesai.'
          : 'Bonus ' + esc(siklusTeks(b)) + ' belum bisa cair: omset Rp' + rp(b.omset) + ' dari batas Rp' + rp(b.batas) + '.') + '</p>';
        else lama += b.dibayar_tgl
          ? item(esc(siklusTeks(b)), 'Ditransfer ' + esc(tgl(b.dibayar_tgl)), b.jumlah, (BN_URL[b.path] ? '<a class="kg-mini" href="' + esc(BN_URL[b.path]) + '" target="_blank" rel="noopener">Lihat bukti</a>' : '') + (OWNER && (!dm || b.path) ? '<button type="button" class="kg-batal" data-bn-batal' + kunci + '>Batalkan tanda</button>' : ''))
          : item(esc(siklusTeks(b)), 'Omset tidak melewati batas Rp' + rp(b.batas), 0, '');
      });
      return '<article class="kg-orang' + (o.tunggu ? ' tunggu' : '') + '"><header><div><b>' + esc(s.nama) + '</b><small>' + esc(PERAN[s.peran] || s.peran) + '</small></div>' +
        (o.tunggu ? '<span class="kg-orang-total"><small>Perlu ditransfer</small>Rp' + rp(o.tunggu) + '</span>' : '') + '</header>' +
        barisRek(s.email, s.nama) + isi + catatan + (lama ? '<details class="kg-riwayat"><summary>Riwayat bonus</summary>' + lama + '</details>' : '') + '</article>';
    }).join('') || '<p class="kg-sub">Belum ada anggota tim.</p>';
  }
  $('kgTimDaftar').addEventListener('click', function (e) {
    var c = e.target.closest('[data-gj]');
    if (c) {
      var email = c.getAttribute('data-gj'), s = GJ.filter(function (x) { return x.email === email; })[0]; if (!s) return;
      var ok = c.getAttribute('data-ok') === '1';
      var bl = BULAN_DATA;
      if (bl !== BULAN || !yakin(ok, s.nama + ' (gaji ' + namaBulan(bl) + ')', s.gaji, email)) return;
      c.disabled = true;
      rpc('keu_gaji_bayar', { p_email: email, p_bulan: bl, p_status: 'dijadwalkan', p_tgl: null })
        .then(function () { pesan(''); muatGj(); }).catch(function (er) { c.disabled = false; pesan(er.message, true); });
      return;
    }
    var u = e.target.closest('[data-gj-bukti]');
    if (u) {
      var x = GJ.filter(function (y) { return y.email === u.getAttribute('data-gj-bukti'); })[0]; if (!x || BULAN_DATA !== BULAN) return;
      var lunas = !!(x.bayar && x.bayar.status === 'lunas'), jml = lunas && x.bayar.jumlah != null ? x.bayar.jumlah : x.gaji;
      bukaTransfer({ email: x.email, gaji: BULAN_DATA, jumlah: jml }, x.nama, 'Gaji ' + namaBulan(BULAN_DATA), lunas && x.bayar.dibayar_tgl);
      return;
    }
    var g = e.target.closest('[data-gaji]');
    if (g) {
      var v = window.prompt('Gaji bulanan (Rp, angka saja). Kosongkan untuk menghapus.', '');
      if (v === null) return;
      var n = v.trim() === '' ? null : parseInt(v.replace(/\D/g, ''), 10);
      rpc('keu_gaji_atur', { p_email: g.getAttribute('data-gaji'), p_jumlah: n }).then(muatGj).catch(function (er) { pesan(er.message, true); });
      return;
    }
    var t = e.target.closest('[data-bn-bayar], [data-bn-batal]'); if (!t) return;
    var em = t.getAttribute('data-email'), mulai = t.getAttribute('data-mulai');
    var o = BN.filter(function (x) { return x.email === em; })[0], b = o && o.bonus.filter(function (x) { return x.mulai === mulai; })[0]; if (!b) return;
    if (t.hasAttribute('data-bn-batal')) {
      if (!window.confirm('Batalkan tanda "sudah ditransfer" untuk ' + o.nama + ', siklus ' + siklusTeks(b) + '?')) return;
      rpc(b.jenis === 'dm' ? 'keu_bonus_dm_batal' : 'keu_bonus_batal', { p_email: em, p_mulai: mulai }).then(muatGj).catch(function (er) { pesan(er.message, true); });
      return;
    }
    bukaTransfer({ email: em, b: b, jumlah: b.jumlah }, o.nama, 'Bonus ' + siklusTeks(b));
  });
  function bukaTransfer(pilih, nama, judul, tglLama) {
    BN_PILIH = pilih; var em = pilih.email;
    $('kgBnJudul').textContent = pilih.gaji ? 'Transfer gaji' : 'Transfer bonus';
    var f = $('kgBnForm'); f.reset(); f.tgl.value = tglLama || hariIni(); f.tgl.max = hariIni(); $('kgBnInfo').textContent = ''; $('kgBnKirim').disabled = false; pratinjauBn(null);
    var r = REK[em];
    var salin = function (v, apa) { return '<button type="button" class="kg-salin" data-salin="' + v + '" aria-label="Salin ' + apa + '">Salin</button>'; };
    $('kgBnRingkas').innerHTML = '<div class="kg-bn-ringkas"><p><b>' + esc(nama) + '</b><small>' + esc(judul) + '</small></p>' +
      '<p class="kg-bn-baris"><span><small>Nominal</small><strong>Rp' + rp(pilih.jumlah) + '</strong></span>' + salin(Number(pilih.jumlah), 'nominal') + '</p>' +
      (r ? '<p class="kg-bn-baris"><span><small>' + esc(r.bank) + '</small><strong>' + esc(r.no_rek) + '</strong></span>' + salin(String(r.no_rek).replace(/[^0-9]/g, ''), 'nomor rekening') + '</p>'
         : '<p class="kg-kosong">Rekening kosong. Tutup, lalu isi rekeningnya dulu.</p>') + '</div>';
    $('kgBnDlg').showModal();
  }
  $('kgBnDlg').addEventListener('cancel', function (e) { if (BN_KIRIM) e.preventDefault(); });
  $('kgBnBatal').addEventListener('click', function () { $('kgBnDlg').close(); });
  var PRATINJAU = '';
  function pratinjauBn(berkas) {
    var img = $('kgBnPratinjau'); if (PRATINJAU) URL.revokeObjectURL(PRATINJAU);
    PRATINJAU = berkas && /^image\//.test(berkas.type) ? URL.createObjectURL(berkas) : '';
    img.hidden = !PRATINJAU; if (PRATINJAU) img.src = PRATINJAU; else img.removeAttribute('src');
    $('kgBnNama').textContent = berkas ? berkas.name + ' (ketuk untuk ganti)' : 'Ketuk untuk pilih foto atau PDF';
  }
  $('kgBnForm').berkas.addEventListener('change', function () { var f = this.files[0] || null; pratinjauBn(f); $('kgBnInfo').textContent = ''; });
  $('kgBnForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target, berkas = f.berkas.files[0], p = BN_PILIH; if (!p || BN_KIRIM) return;
    if (!f.tgl.value) { $('kgBnInfo').textContent = 'Isi tanggal transfer dulu.'; f.tgl.focus(); return; }
    if (!berkas) { $('kgBnInfo').textContent = 'Pilih bukti transfer dulu (foto atau PDF).'; f.berkas.focus(); return; }
    var ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[berkas.type];
    if (!ext || berkas.size > 6 * 1024 * 1024) { $('kgBnInfo').textContent = 'Berkas harus JPG, PNG, WEBP, atau PDF, maksimal 6 MB.'; return; }
    var kunci = function (on) { $('kgBnKirim').disabled = on; $('kgBnBatal').disabled = on; BN_KIRIM = on; };
    var path = (p.gaji ? 'gaji/' : 'bonus/') + p.email + '/' + (p.gaji || p.b.mulai) + '-' + Date.now() + '.' + ext, naik = false;
    kunci(true); $('kgBnInfo').textContent = 'Mengunggah…';
    sb.storage.from('bukti-gaji').upload(path, berkas, { contentType: berkas.type }).then(function (r) {
      if (r.error) throw new Error(r.error.message); naik = true;
      var simpan = p.gaji ? sb.rpc('keu_gaji_bukti', { p_email: p.email, p_bulan: p.gaji, p_jumlah: p.jumlah, p_path: path, p_tgl: f.tgl.value })
        : sb.rpc(p.b.jenis === 'dm' ? 'keu_bonus_dm_bayar' : 'keu_bonus_bayar', { p_email: p.email, p_mulai: p.b.mulai, p_jumlah: p.b.jumlah, p_path: path, p_tgl: f.tgl.value });
      return simpan.then(function (x) {
        /* Berkas dihapus hanya bila server jelas menolak; kalau jawaban hilang di jalan, pembayaran mungkin sudah tercatat. */
        if (x.error) { if (x.error.code) naik = false, sb.storage.from('bukti-gaji').remove([path]); throw new Error(x.error.message); }
      });
    }).then(function () { kunci(false); $('kgBnDlg').close(); pesan(''); return muatGj(); }).catch(function (er) {
      kunci(false); $('kgBnInfo').textContent = er.message + (naik ? ' Muat ulang halaman dan cek statusnya sebelum mengulang.' : ''); muatGj();
    });
  });

  /* ---------- Rekening ---------- */
  var rekEmail = '';
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-rek]'); if (!t) return;
    rekEmail = t.getAttribute('data-rek');
    var f = $('kgRekForm'), r = REK[rekEmail] || {};
    $('kgRekJudul').textContent = 'Rekening ' + t.getAttribute('data-nama');
    f.bank.value = r.bank || ''; f.no.value = r.no_rek || ''; f.nama.value = r.atas_nama || t.getAttribute('data-nama');
    $('kgRek').showModal();
  });
  $('kgRekBatal').addEventListener('click', function () { $('kgRek').close(); });
  $('kgRekForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    rpc('rekening_atur', { p_email: rekEmail, p_bank: f.bank.value, p_no: f.no.value, p_nama: f.nama.value })
      .then(function () { $('kgRek').close(); var tt = document.querySelector('.kg-tabs [aria-selected="true"]').getAttribute('data-t'); (tt === 'mk' ? muatMk : muatGj)(); })
      .catch(function (er) { pesan(er.message, true); $('kgRek').close(); });
  });


  /* ---------- Notifikasi ---------- */
  function waktuRelatif(iso) {
    try { var d = new Date(iso), m = Math.round((Date.now() - d.getTime()) / 60000); if (m < 1) return 'baru saja'; if (m < 60) return m + ' menit lalu'; if (m < 1440) return Math.round(m / 60) + ' jam lalu'; return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }); } catch (e) { return ''; }
  }
  function muatLencana() {
    rpc('keu_notifikasi_saya').then(function (r) {
      var n = (r || []).filter(function (x) { return !x.dibaca_at; }).length, l = $('kgLencana');
      l.hidden = !n; l.textContent = String(n);
    }).catch(function () { /* lencana tidak wajib */ });
  }
  function muatNt() {
    rpc('keu_notifikasi_saya').then(function (r) {
      r = r || []; var belum = r.filter(function (x) { return !x.dibaca_at; }).length;
      $('kgNtRingkas').textContent = r.length ? belum + ' belum dibaca dari ' + r.length + ' notifikasi' : 'Belum ada notifikasi.';
      $('kgNtSemua').disabled = !belum;
      $('kgNtDaftar').innerHTML = r.map(function (x) {
        return '<div class="kg-nt-item' + (x.dibaca_at ? '' : ' baru') + '"><b>' + esc(x.judul) + '</b><span>' + esc(x.isi || '') + '</span><small>' + esc(waktuRelatif(x.dibuat_at)) + '</small></div>';
      }).join('');
      var l = $('kgLencana'); l.hidden = !belum; l.textContent = String(belum);
    }).catch(function (e) { $('kgNtRingkas').textContent = e.message; });
  }
  $('kgNtSemua').addEventListener('click', function () { rpc('keu_notifikasi_baca').then(muatNt).catch(function (e) { pesan(e.message, true); }); });

  /* ---------- Tab dan mulai ---------- */
  document.querySelector('.kg-tabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-t]'); if (!b) return;
    document.querySelectorAll('.kg-tabs button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
    var tt = b.getAttribute('data-t'); $('kgMk').hidden = tt !== 'mk'; $('kgKr').hidden = tt !== 'kr'; $('kgGj').hidden = tt !== 'gj'; $('kgNt').hidden = tt !== 'nt'; $('kgKs').hidden = tt !== 'ks'; if (tt === 'ks') muatKs();
    if (tt === 'kr') muatKr();
    if (tt === 'gj') muatGj();
    if (tt === 'nt') muatNt();
  });
  $('kgPeriode').addEventListener('change', function () { PER = JSON.parse(this.value); FMK = 'semua'; MK = []; $('kgRekap').innerHTML = ''; $('kgStatus').innerHTML = ''; $('kgKurang').innerHTML = ''; lencanaKr(); $('kgSaringMk').hidden = true; muatMk(); });
  $('kgCari').addEventListener('input', gambarMk);
  $('kgBulan').addEventListener('change', function () { BULAN = this.value; muatGj(); });
  pasangSaring('kgRekap', 'kgSaringMk', function () { return FMK; }, function (f) { FMK = f; gambarMk(); });

  /* Periode yang dibuka pertama kali: yang terbaru dan sudah selesai, karena itu yang perlu dibayar. */
  function periodeAwal(p) {
    var calon = p.slice().sort(function (a, b) { return (parseInt(b.periode.slice(1), 10) - parseInt(a.periode.slice(1), 10)) || String(b.gelombang).localeCompare(String(a.gelombang)); }).slice(0, 3);
    function coba(i) {
      if (i >= calon.length) return Promise.resolve(p[0] || null);
      return rpc('admin_mukafaah', { p_periode: calon[i].periode, p_gel: calon[i].gelombang }).then(function (r) {
        return !r || !r.length || (r[0].data && r[0].data.berjalan) ? coba(i + 1) : calon[i];
      });
    }
    return coba(0).catch(function () { return p[0] || null; });
  }

  /* Rekening asal uang keluar, dipakai hitungan saldo kas Pembina. */
  function muatKs() {
    rpc('kas_asal_daftar').then(function (d) {
      $('kgKsDaftar').innerHTML = d.keluar.map(function (x) {
        var opsi = (d.rekening.some(function (r) { return r.id === x.rekening_id; }) ? '' : '<option value="" selected>Pilih rekening</option>') + d.rekening.map(function (r) { return '<option value="' + r.id + '"' + (r.id === x.rekening_id ? ' selected' : '') + '>' + esc(r.nama) + '</option>'; }).join('');
        var data = ' data-sumber="' + esc(x.sumber) + '" data-kunci="' + esc(x.kunci) + '"';
        return '<div class="kg-item"><div class="kg-item-teks"><b>' + esc(x.ket) + '</b><small>' + esc(tgl(x.tanggal)) + (x.tertulis ? '' : ' · rekening dianggap') + '</small></div>' +
          (x.jumlah == null ? '<button type="button" class="kg-mini" data-nominal' + data + '>Isi nominal</button>' : '<b>Rp' + rp(x.jumlah) + '</b>') +
          '<select aria-label="Dari rekening"' + data + '>' + opsi + '</select></div>';
      }).join('') || '<p class="kg-sub">Belum ada uang keluar 14 hari terakhir.</p>';
    }).catch(function (e) { $('kgKsDaftar').innerHTML = ''; $('kgKsInfo').textContent = e.message; });
  }
  function aturKs(el, rek, jumlah) {
    $('kgKsInfo').textContent = 'Menyimpan…';
    rpc('kas_asal_atur', { p_sumber: el.getAttribute('data-sumber'), p_kunci: el.getAttribute('data-kunci'), p_rekening: rek, p_jumlah: jumlah })
      .then(function () { $('kgKsInfo').textContent = 'Tersimpan.'; muatKs(); }).catch(function (e) { $('kgKsInfo').textContent = 'Belum tersimpan: ' + e.message; });
  }
  $('kgKsDaftar').addEventListener('change', function (e) { var s = e.target.closest('select[data-sumber]'); if (s && s.value) aturKs(s, Number(s.value), null); });
  $('kgKsDaftar').addEventListener('click', function (e) {
    var b = e.target.closest('[data-nominal]'); if (!b) return;
    var v = Number(String(window.prompt('Nominal sesuai bukti transfer (Rp):') || '').trim().replace(/[.,]\d{1,2}$/, '').replace(/[^0-9]/g, '')); /* sen dibuang */
    if (v && window.confirm('Simpan nominal Rp' + rp(v) + '?')) aturKs(b, null, v);
  });

  function mulai() {
    sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session;
      if (!s) { pesan('Anda belum masuk. Masuk dengan akun Finance atau Pembina, lalu buka halaman ini lagi.', true); return; }
      OWNER = false;
      return rpc('akses_saya').then(function (a) {
        if (!a.some(function (x) { return x.kunci === 'finance'; })) { pesan('Akun ini tidak punya akses Keuangan.', true); return; }
        if (window.MTO_PINDAH_AKUN) window.MTO_PINDAH_AKUN(sb, $('kgAksi'));
        if (window.MTO_PUSH) window.MTO_PUSH.bangun(sb, '#kgNtKartu', '.none', '/keuangan');
        muatLencana();
        return rpc('keu_saya').then(function (k) { OWNER = !!(k && k.owner); })
          .then(function () { return rpc('keu_periode_daftar'); }).then(function (p) {
          $('kgPeriode').innerHTML = (p || []).map(function (x) { return '<option value="' + esc(JSON.stringify(x)) + '">' + esc(x.periode + ' · ' + x.gelombang) + '</option>'; }).join('');
          var d = new Date(Date.now() + 7 * 3600e3); BULAN = d.toISOString().slice(0, 7); $('kgBulan').value = BULAN;
          return periodeAwal(p || []).then(function (x) {
            PER = x;
            if (x) $('kgPeriode').value = JSON.stringify(x);
            pesan(''); $('kgPanel').hidden = false; muatMk(); muatKr(); muatGj();
            if (location.hash === '#koreksi') document.querySelector('.kg-tabs [data-t="kr"]').click();
            if (location.hash === '#bonus') document.querySelector('.kg-tabs [data-t="gj"]').click();
          });
        });
      });
    }).catch(function (e) { pesan(e.message, true); });
  }
  $('kgKeluar').addEventListener('click', function () { sb.auth.signOut().then(function () { location.replace('login'); }, function () { location.replace('login'); }); });

  var sc = document.createElement('script'); sc.src = JS_SB;
  sc.onload = function () { sb = window.supabase.createClient(URL_SB, KUNCI); mulai(); };
  sc.onerror = function () { pesan('Gagal memuat. Periksa koneksi lalu muat ulang.', true); };
  document.head.appendChild(sc);
})();
