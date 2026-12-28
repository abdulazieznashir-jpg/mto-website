/* Halaman Keuangan (Finance + Pembina): mukafaah pengajar, gaji tim, rekening, dan centang transfer.
 * Semua data lewat RPC SECURITY DEFINER yang memeriksa akses di database (_boleh_keuangan). */
(function () {
  var URL_SB = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var KUNCI = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var JS_SB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var $ = function (id) { return document.getElementById(id); };
  var sb, REK = {}, MK = [], GJ = [], PER = null, BULAN = '', OWNER = false, BK = [], KR = [], UP = null, SIBUK = false, FMK = 'semua', FGJ = 'semua';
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
  function tombolBayar(attr, email, ok, mati) {
    return '<button type="button" class="' + (ok ? 'kg-batal' : 'kg-bayar') + '" ' + attr + '="' + esc(email) + '" data-ok="' + (ok ? 1 : 0) + '"' + (mati ? ' disabled' : '') + '>' + (ok ? 'Batalkan tanda' : 'Tandai sudah ditransfer') + '</button>';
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
    var dibayar = transfer >= total ? transfer : Math.min(total, transfer + Math.max(0, koreksi));
    return { total: total, ok: ok, dibayar: dibayar, kurang: Math.max(0, total - dibayar) };
  }

  /* ---------- Mukafaah ---------- */
  function muatMk() {
    if (!PER) return;
    $('kgMkBody').innerHTML = '<tr><td colspan="10">Memuat…</td></tr>';
    Promise.all([rpc('admin_mukafaah', { p_periode: PER.periode, p_gel: PER.gelombang }), rpc('keu_rekening_daftar'), rpc('keu_bukti_daftar', { p_periode: PER.periode, p_gel: PER.gelombang })]).then(function (x) {
      MK = x[0] || []; REK = x[1] || {}; BK = x[2] || []; gambarMk();
    }).catch(function (e) { $('kgMkBody').innerHTML = '<tr><td colspan="10" class="kg-kosong">' + esc(e.message) + '</td></tr>'; });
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
    var tot = 0, lunas = 0, sisa = 0, peserta = 0, nBayar = 0, nLunas = 0, nRek = 0;
    MK.forEach(function (g) {
      var h = hitungBayar(g); tot += h.total; lunas += h.dibayar; sisa += h.kurang; peserta += ((g.data || {}).rincian || []).length;
      if (h.total) { nBayar++; if (!h.kurang) nLunas++; else if (!REK[g.email]) nRek++; }
    });
    var d0 = MK.length ? MK[0].data || {} : {};
    if (FMK === 'rek' && !nRek) FMK = 'semua';
    $('kgStatus').innerHTML = MK.length ? ringkasan(d0, tot, lunas, sisa, peserta, nBayar, nLunas) : '';
    $('kgRekap').innerHTML = kartu('semua', FMK, 'total', 'Total gaji', tot) + kartu('lunas', FMK, 'ok', 'Sudah disalurkan', lunas) + kartu('belum', FMK, d0.berjalan ? 'nanti' : 'belum', 'Belum disalurkan', sisa) +
      (nRek ? '<button type="button" class="kg-chip" data-f="rek" aria-pressed="' + (FMK === 'rek') + '">' + nRek + ' pengajar belum punya rekening</button>' : '');
    var tampil = MK.filter(function (g) {
      var h = hitungBayar(g);
      if (FMK === 'lunas' && !h.dibayar) return false;
      if (FMK === 'belum' && !h.kurang) return false;
      if (FMK === 'rek' && (!h.kurang || REK[g.email])) return false;
      return !q || (g.nama || '').toLowerCase().indexOf(q) !== -1;
    });
    /* Yang belum dibayar di atas, yang tidak punya gaji periode ini paling bawah. */
    var urut = function (g) { var h = hitungBayar(g); return !h.total ? 2 : (h.kurang ? 0 : 1); };
    tampil = tampil.slice().sort(function (a, b) { return urut(a) - urut(b) || String(a.nama).localeCompare(String(b.nama), 'id'); });
    ketSaring($('kgSaringMk'), FMK, tampil.length, 'pengajar');
    var no = 0;
    $('kgMkBody').innerHTML = tampil.map(function (g) {
      var d = g.data || {}, b = d.bayar, h = hitungBayar(g), ok = h.ok, n = (d.rincian || []).length;
      var jk = /^l/i.test(g.jk || '') ? 'Ikhwan' : (/^p/i.test(g.jk || '') ? 'Akhwat' : '');
      var stat = !h.total ? lencanaStat('nol', 'Tidak ada gaji') : ok ? (h.kurang ? lencanaStat('kurang', 'Kurang Rp' + rp(h.kurang)) : lencanaStat('lunas', 'Sudah ditransfer')) : (d.berjalan ? lencanaStat('nanti', 'Belum waktunya') : lencanaStat('belum', 'Belum ditransfer'));
      var tanggal = ok && b.dibayar_tgl ? tgl(b.dibayar_tgl) : '';
      no++;
      return '<tr class="' + (ok ? 'lunas' : '') + (!h.total ? ' nol' : '') + '"><td class="k-no" data-label="No">' + no + '</td><td class="k-nama" data-label="Nama">' + esc(g.nama) +
        '<small class="kg-meta">' + esc([n + ' peserta', jk, g.skema ? 'skema ' + g.skema : ''].filter(Boolean).join(' · ')) + '</small></td>' +
        '<td class="k-kat" data-label="Kategori">' + (jk || '—') + '</td>' +
        '<td class="k-skema" data-label="Skema">' + (g.skema ? '<span class="kg-skema ' + esc(g.skema) + '">' + (g.skema === 'baru' ? 'Baru' : 'Lama') + '</span>' : '—') + '</td>' +
        '<td class="k-n k-peserta" data-label="Peserta">' + n + '</td><td class="k-n k-total" data-label="Total gaji">Rp' + rp(h.total) + '</td>' +
        rekCell(g.email, g.nama) +
        '<td class="k-stat" data-label="Status penyaluran">' + stat + (tanggal ? '<small class="kg-tgl">' + esc(tanggal) + '</small>' : '') +
        '<span class="kg-aksi-baris">' + (h.total ? tombolBayar('data-bayar', g.email, ok) : '') + tombolBukti(g) +
        (ok && h.kurang ? '<button type="button" class="kg-mini" data-ke-koreksi>Lihat di Koreksi</button>' : '') + '</span></td>' +
        '<td class="k-tgl" data-label="Tanggal">' + (tanggal ? esc(tanggal) : '—') + '</td></tr>';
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
    var c = e.target.closest('[data-bayar]'); if (!c) return;
    var email = c.getAttribute('data-bayar'), g = MK.filter(function (x) { return x.email === email; })[0]; if (!g) return;
    var ok = c.getAttribute('data-ok') === '1';
    if (!yakin(ok, g.nama, g.data.total, email)) return;
    c.disabled = true;
    rpc('admin_mukafaah_bayar', { p_email: email, p_periode: PER.periode, p_gel: PER.gelombang, p_status: ok ? 'dijadwalkan' : 'lunas', p_jumlah: g.data.total, p_tgl: ok ? null : hariIni(), p_catatan: null })
      .then(function () { pesan(''); muatMk(); }).catch(function (er) { c.disabled = false; pesan(er.message, true); });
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
    var o = UP.opsi, berkas = UP.berkas.slice(), naik = [], items = [], tandai = !o.koreksi && $('kgUpTandai').checked, dikirim = false;
    var tombol = $('kgUpKirim'); kunci(true);
    var ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
    berkas.reduce(function (p, b, i) {
      return p.then(function () {
        tombol.textContent = 'Mengunggah ' + (i + 1) + '/' + berkas.length + '…';
        var path = o.periode + '-' + o.gelombang + '/' + idAcak() + '.' + ext[b.file.type];
        return sb.storage.from('bukti-gaji').upload(path, b.file, { contentType: b.file.type }).then(function (r) {
          if (r.error) throw new Error(r.error.message);
          naik.push(path); items.push({ email: b.email, periode: o.periode, gelombang: o.gelombang, path: path, koreksi_id: o.koreksi || null });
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
      cekSiap(); $('kgUpInfo').textContent = er.message;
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
    $('kgKrDaftar').innerHTML = KR.map(function (k) {
      var buka = k.status === 'diajukan', lb = buka ? 'Menunggu' : (k.status === 'dibayar' ? 'Sudah ditransfer' : 'Dijawab, tidak dibayar');
      return '<article class="kg-kr ' + esc(k.status) + '"><header><div><b>' + esc(k.nama) + '</b><small>' + esc(k.periode + ' · ' + k.gelombang + ' · ' + (KATEGORI[k.kategori] || k.kategori)) + ' · ' + esc(waktuRelatif(k.dibuat_at)) + (k.sendiri ? '' : ' · dicatat admin') + '</small></div><span class="kg-kr-tag">' + lb + '</span></header>' +
        (k.selisih ? '<p class="kg-kr-nom">Kurang Rp' + rp(k.selisih) + '</p>' : '') + '<p>' + esc(k.alasan) + '</p>' +
        (k.jawaban ? '<p class="kg-kr-jawab">Jawaban: ' + esc(k.jawaban) + '</p>' : '') +
        ((k.bukti || []).length ? '<div class="kg-thumbs">' + k.bukti.map(function (b) { return '<figure>' + gambarBukti(u[b.path], b.path) + '<button type="button" class="kg-mini" data-hapus="' + b.id + '">Hapus</button></figure>'; }).join('') + '</div>' : '') +
        (buka ? '<div class="kg-kr-aksi"><button type="button" class="kg-pri" data-kr-bayar="' + k.id + '">Sudah ditransfer: unggah bukti</button><button type="button" class="kg-sek" data-kr-tolak="' + k.id + '">Tidak dibayar</button></div>' : '') +
        '</article>';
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
    var b = e.target.closest('[data-kr-bayar]'), t = e.target.closest('[data-kr-tolak]'); if (!b && !t) return;
    var id = Number((b || t).getAttribute(b ? 'data-kr-bayar' : 'data-kr-tolak')), k = KR.filter(function (x) { return x.id === id; })[0]; if (!k) return;
    if (b) { bukaUnggah({ email: k.email, nama: k.nama, periode: k.periode, gelombang: k.gelombang, koreksi: k.id }); return; }
    var alasan = window.prompt('Alasan tidak dibayar (akan dibaca pengajar):', '');
    if (alasan === null) return;
    rpc('keu_koreksi_selesai', { p_id: id, p_status: 'ditolak', p_jawaban: alasan }).then(function () { pesan(''); muatKr(); }).catch(function (er) { pesan(er.message, true); });
  });
  $('kgKrCatat').addEventListener('click', function () {
    if (!PER) return;
    var f = $('kgKrForm'); f.reset();
    $('kgKrJudul').textContent = 'Catat koreksi · ' + PER.periode + ' ' + PER.gelombang;
    f.email.innerHTML = '<option value="">Pilih pengajar…</option>' + MK.map(function (g) { return '<option value="' + esc(g.email) + '">' + esc(g.nama) + '</option>'; }).join('');
    f.kategori.innerHTML = Object.keys(KATEGORI).map(function (x) { return '<option value="' + x + '">' + esc(KATEGORI[x]) + '</option>'; }).join('');
    $('kgKrInfo').textContent = '';
    $('kgKrDlg').showModal();
  });
  $('kgKrBatal').addEventListener('click', function () { $('kgKrDlg').close(); });
  $('kgKrForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    var n = angkaRp(f.selisih.value);
    rpc('keu_koreksi_catat', { p_email: f.email.value, p_periode: PER.periode, p_gel: PER.gelombang, p_kategori: f.kategori.value, p_selisih: n > 0 ? n : null, p_alasan: f.alasan.value })
      .then(function () { $('kgKrDlg').close(); muatKr(); }).catch(function (er) { $('kgKrInfo').textContent = er.message; });
  });

  /* ---------- Gaji tim ---------- */
  var PERAN = { aftersales: 'After Sales', dealmaker: 'Deal Maker', hrd: 'HRD', koordinator: 'Koordinator', medsos: 'Media Sosial', lainnya: 'Lainnya' };
  function muatGj() {
    if (!BULAN) return;
    $('kgGjBody').innerHTML = '<tr><td colspan="8">Memuat…</td></tr>';
    Promise.all([rpc('keu_gaji_daftar', { p_bulan: BULAN }), rpc('keu_rekening_daftar')]).then(function (x) { GJ = x[0] || []; REK = x[1] || {}; gambarGj(); })
      .catch(function (e) { $('kgGjBody').innerHTML = '<tr><td colspan="8" class="kg-kosong">' + esc(e.message) + '</td></tr>'; });
  }
  function gambarGj() {
    var tot = 0, lunas = 0;
    GJ.forEach(function (s) { tot += s.gaji || 0; if (s.bayar && s.bayar.status === 'lunas') lunas += s.gaji || 0; });
    $('kgGjRekap').innerHTML = '<div><small>Jumlah tim</small><b>' + GJ.length + '</b></div>' + kartu('semua', FGJ, 'total', 'Total gaji bulan ini', tot) + kartu('lunas', FGJ, 'ok', 'Sudah disalurkan', lunas) + kartu('belum', FGJ, 'belum', 'Belum disalurkan', tot - lunas);
    var tampil = GJ.filter(function (s) {
      var ok = !!(s.bayar && s.bayar.status === 'lunas');
      return FGJ === 'lunas' ? ok : (FGJ === 'belum' ? !ok && !!s.gaji : true);
    });
    ketSaring($('kgSaringGj'), FGJ, tampil.length, 'anggota tim');
    $('kgGjBody').innerHTML = tampil.map(function (s, i) {
      var b = s.bayar, ok = b && b.status === 'lunas', tanggal = ok && b.dibayar_tgl ? tgl(b.dibayar_tgl) : '';
      return '<tr class="' + (ok ? 'lunas' : '') + '"><td class="k-no" data-label="No">' + (i + 1) + '</td><td class="k-nama" data-label="Nama">' + esc(s.nama) + '<small class="kg-meta">' + esc(PERAN[s.peran] || s.peran) + '</small></td><td class="k-kat" data-label="Peran">' + esc(PERAN[s.peran] || s.peran) + '</td>' +
        '<td class="k-n k-total" data-label="Gaji bulanan">' + (s.gaji == null ? '<span class="kg-kosong">Belum diatur</span>' : 'Rp' + rp(s.gaji)) + (OWNER ? ' <button type="button" class="kg-mini" data-gaji="' + esc(s.email) + '">Atur</button>' : '') + '</td>' +
        rekCell(s.email, s.nama) +
        '<td class="k-stat" data-label="Status penyaluran">' + (ok ? lencanaStat('lunas', 'Sudah ditransfer') : lencanaStat(s.gaji ? 'belum' : 'nol', s.gaji ? 'Belum ditransfer' : 'Gaji belum diatur')) + (tanggal ? '<small class="kg-tgl">' + esc(tanggal) + '</small>' : '') +
        '<span class="kg-aksi-baris">' + (s.gaji ? tombolBayar('data-gj', s.email, ok) : '') + '</span></td>' +
        '<td class="k-tgl" data-label="Tanggal">' + (tanggal ? esc(tanggal) : '—') + '</td></tr>';
    }).join('') || '<tr><td colspan="8">' + (GJ.length ? 'Tidak ada anggota tim yang cocok.' : 'Belum ada anggota tim.') + '</td></tr>';
  }
  $('kgGjBody').addEventListener('click', function (e) {
    var c = e.target.closest('[data-gj]'); if (!c) return;
    var email = c.getAttribute('data-gj'), s = GJ.filter(function (x) { return x.email === email; })[0]; if (!s) return;
    var ok = c.getAttribute('data-ok') === '1';
    if (!yakin(ok, s.nama, s.gaji, email)) return;
    c.disabled = true;
    rpc('keu_gaji_bayar', { p_email: email, p_bulan: BULAN, p_status: ok ? 'dijadwalkan' : 'lunas', p_tgl: ok ? null : hariIni() })
      .then(function () { pesan(''); muatGj(); }).catch(function (er) { c.disabled = false; pesan(er.message, true); });
  });
  $('kgGjBody').addEventListener('click', function (e) {
    var t = e.target.closest('[data-gaji]'); if (!t) return;
    var v = window.prompt('Gaji bulanan (Rp, angka saja). Kosongkan untuk menghapus.', '');
    if (v === null) return;
    var n = v.trim() === '' ? null : parseInt(v.replace(/\D/g, ''), 10);
    rpc('keu_gaji_atur', { p_email: t.getAttribute('data-gaji'), p_jumlah: n }).then(muatGj).catch(function (er) { pesan(er.message, true); });
  });

  /* ---------- Bonus After Sales (1% omset per siklus 10-9) ---------- */
  var BN = [], BN_PILIH = null, BN_KIRIM = false;
  $('kgBnDlg').addEventListener('cancel', function (e) { if (BN_KIRIM) e.preventDefault(); });
  function siklusTeks(b) { return tgl(b.mulai) + ' sampai ' + tgl(b.akhir); }
  function muatBn() {
    return Promise.all([rpc('keu_bonus_daftar'), rpc('keu_rekening_daftar')]).then(function (x) {
      BN = x[0] || []; REK = x[1] || {};
      return tautan([].concat.apply([], BN.map(function (s) { return s.bonus.map(function (b) { return b.path; }).filter(Boolean); }))).then(gambarBn);
    }).catch(function () { $('kgBonusBagian').hidden = true; /* fitur belum dipasang di database */ });
  }
  function gambarBn(url) {
    var tunda = 0; BN.forEach(function (s) { s.bonus.forEach(function (b) { if (!b.berjalan && !b.dibayar_tgl && b.jumlah > 0) tunda++; }); });
    var l = $('kgLencanaGj'); l.hidden = !tunda; l.textContent = String(tunda);
    $('kgBonusBagian').hidden = !BN.length;
    $('kgBonus').innerHTML = BN.map(function (s) {
      return '<div class="kg-wrap"><table class="kg-tabel"><thead><tr><th>No</th><th>Nama</th><th class="k-n">Bonus 1% (Rp)</th><th>Bank</th><th>No. rekening</th><th>Status penyaluran</th></tr></thead><tbody>' +
        s.bonus.map(function (b, i) {
          var ok = !!b.dibayar_tgl, kunci = ' data-email="' + esc(s.email) + '" data-mulai="' + esc(b.mulai) + '"';
          return '<tr class="' + (ok ? 'lunas' : '') + '"><td class="k-no" data-label="No">' + (i + 1) + '</td><td class="k-nama" data-label="Nama">' + esc(s.nama) + '<small class="kg-meta">' + esc(siklusTeks(b)) + '<br>Omset Rp' + rp(b.omset) + '<br>Batas Rp' + rp(b.batas) + '</small></td>' +
            '<td class="k-n k-total" data-label="Bonus 1%">Rp' + rp(b.jumlah) + '</td>' + rekCell(s.email, s.nama) +
            '<td class="k-stat" data-label="Status penyaluran">' + (ok ? lencanaStat('lunas', 'Sudah ditransfer') + '<small class="kg-tgl">' + esc(tgl(b.dibayar_tgl)) + '</small>' : b.berjalan ? lencanaStat('nanti', 'Siklus berjalan') : b.jumlah > 0 ? lencanaStat('belum', 'Belum ditransfer') : lencanaStat('nol', 'Di bawah batas, tidak cair')) +
            '<span class="kg-aksi-baris">' + (ok ? (url[b.path] ? '<a class="kg-mini" href="' + esc(url[b.path]) + '" target="_blank" rel="noopener">Lihat bukti</a>' : '') + (OWNER ? ' <button type="button" class="kg-mini" data-bn-batal' + kunci + '>Batalkan</button>' : '')
              : (!b.berjalan && b.jumlah > 0 ? '<button type="button" class="kg-mini" data-bn-bayar' + kunci + '>Transfer &amp; unggah bukti</button>' : '')) + '</span></td></tr>';
        }).join('') + '</tbody></table></div>';
    }).join('');
  }
  $('kgBonus').addEventListener('click', function (e) {
    var t = e.target.closest('[data-bn-bayar], [data-bn-batal]'); if (!t) return;
    var email = t.getAttribute('data-email'), mulai = t.getAttribute('data-mulai');
    var s = BN.filter(function (x) { return x.email === email; })[0], b = s && s.bonus.filter(function (x) { return x.mulai === mulai; })[0]; if (!b) return;
    if (t.hasAttribute('data-bn-batal')) {
      if (!window.confirm('Batalkan tanda "sudah ditransfer" untuk ' + s.nama + ', siklus ' + siklusTeks(b) + '?')) return;
      rpc('keu_bonus_batal', { p_email: email, p_mulai: mulai }).then(muatBn).catch(function (er) { pesan(er.message, true); });
      return;
    }
    BN_PILIH = { email: email, b: b };
    var f = $('kgBnForm'); f.reset(); f.tgl.value = hariIni(); f.tgl.max = hariIni(); $('kgBnInfo').textContent = ''; $('kgBnKirim').disabled = false;
    $('kgBnRingkas').textContent = s.nama + ' · ' + siklusTeks(b) + ' · Rp' + rp(b.jumlah);
    $('kgBnDlg').showModal();
  });
  $('kgBnBatal').addEventListener('click', function () { $('kgBnDlg').close(); });
  $('kgBnForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target, berkas = f.berkas.files[0], p = BN_PILIH; if (!berkas || !p) return;
    var ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[berkas.type];
    if (!ext || berkas.size > 6 * 1024 * 1024) { $('kgBnInfo').textContent = 'Berkas harus JPG, PNG, WEBP, atau PDF, maksimal 6 MB.'; return; }
    var kunci = function (on) { $('kgBnKirim').disabled = on; $('kgBnBatal').disabled = on; BN_KIRIM = on; };
    var path = 'bonus/' + p.email + '/' + p.b.mulai + '-' + Date.now() + '.' + ext, naik = false;
    kunci(true); $('kgBnInfo').textContent = 'Mengunggah…';
    sb.storage.from('bukti-gaji').upload(path, berkas, { contentType: berkas.type }).then(function (r) {
      if (r.error) throw new Error(r.error.message); naik = true;
      return sb.rpc('keu_bonus_bayar', { p_email: p.email, p_mulai: p.b.mulai, p_jumlah: p.b.jumlah, p_path: path, p_tgl: f.tgl.value }).then(function (x) {
        /* Berkas dihapus hanya bila server jelas menolak; kalau jawaban hilang di jalan, pembayaran mungkin sudah tercatat. */
        if (x.error) { if (x.error.code) naik = false, sb.storage.from('bukti-gaji').remove([path]); throw new Error(x.error.message); }
      });
    }).then(function () { kunci(false); $('kgBnDlg').close(); pesan(''); return muatBn(); }).catch(function (er) {
      kunci(false); $('kgBnInfo').textContent = er.message + (naik ? ' Muat ulang halaman dan cek statusnya sebelum mengulang.' : ''); muatBn();
    });
  });

  /* ---------- Bonus rapat (per orang) ---------- */
  var RP = [];
  function muatRp() {
    return Promise.all([rpc('keu_rapat_daftar'), rpc('keu_rekening_daftar')]).then(function (x) { RP = x[0] || []; REK = x[1] || {}; gambarRp(); })
      .catch(function (e) { $('kgRpDaftar').innerHTML = '<p class="kg-kosong">' + esc(e.message) + '</p>'; });
  }
  function gambarRp() {
    var belum = 0, orang = 0, lunas = 0;
    RP.forEach(function (r) {
      if (r.status !== 'disetujui') return;
      r.hadir.forEach(function (h) { if (h.dibayar_tgl) lunas += r.tarif; else { belum += r.tarif; orang++; } });
    });
    var l = $('kgLencanaRp'); l.hidden = !orang; l.textContent = String(orang);
    $('kgRpRingkas').innerHTML = '<div class="belum"><small>Belum ditransfer (' + orang + ')</small><b>Rp' + rp(belum) + '</b></div><div class="ok"><small>Sudah ditransfer</small><b>Rp' + rp(lunas) + '</b></div>';
    $('kgRpDaftar').innerHTML = RP.map(function (r) {
      var judul = '<h2 class="kg-sub">Rapat ' + esc(tgl(r.tanggal)) + ' · Gelombang ' + esc(r.gelombang.slice(1)) + ' · ' + (r.kelompok === 'P' ? 'Akhwat' : 'Ikhwan') + '</h2>';
      if (r.status !== 'disetujui') return judul + '<p class="kg-kosong">' + r.hadir.length + ' orang, Rp' + rp(r.tarif * r.hadir.length) + '. Menunggu persetujuan Pembina di halaman ' + (OWNER ? '<a href="rapat.html">Rapat</a>' : 'Rapat') + '.</p>';
      var urut = r.hadir.slice().sort(function (a, b) { return !!a.dibayar_tgl - !!b.dibayar_tgl || a.nama.localeCompare(b.nama, 'id'); });
      return judul + '<div class="kg-wrap"><table class="kg-tabel"><thead><tr><th>No</th><th>Nama pengajar</th><th class="k-n">Bonus (Rp)</th><th>Bank</th><th>No. rekening</th><th>Status penyaluran</th></tr></thead><tbody>' +
        urut.map(function (h, i) {
          var ok = !!h.dibayar_tgl;
          return '<tr class="' + (ok ? 'lunas' : '') + '"><td class="k-no" data-label="No">' + (i + 1) + '</td><td class="k-nama" data-label="Nama">' + esc(h.nama) + '</td><td class="k-n k-total" data-label="Bonus">Rp' + rp(r.tarif) + '</td>' +
            rekCell(h.email, h.nama) + '<td class="k-stat" data-label="Status penyaluran">' + (ok ? lencanaStat('lunas', 'Sudah ditransfer') + '<small class="kg-tgl">' + esc(tgl(h.dibayar_tgl)) + '</small>' : lencanaStat('belum', 'Belum ditransfer')) +
            '<span class="kg-aksi-baris">' + tombolBayar('data-rapat="' + r.id + '" data-orang', h.email, ok) + '</span></td></tr>';
        }).join('') + '</tbody></table></div>';
    }).join('') || '<p class="kg-sub">Belum ada rapat yang diisi.</p>';
  }
  $('kgRpDaftar').addEventListener('click', function (e) {
    var c = e.target.closest('[data-orang]'); if (!c) return;
    var id = Number(c.getAttribute('data-rapat')), email = c.getAttribute('data-orang'), r = RP.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var h = r.hadir.filter(function (x) { return x.email === email; })[0]; if (!h) return;
    var ok = c.getAttribute('data-ok') === '1';
    if (!yakin(ok, h.nama, r.tarif, email)) return;
    c.disabled = true;
    rpc('keu_rapat_bayar', { p_id: id, p_email: email, p_tgl: ok ? null : hariIni() })
      .then(function () { pesan(''); return muatRp(); }).catch(function (er) { pesan(er.message, true); return muatRp(); });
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
      .then(function () { $('kgRek').close(); var tt = document.querySelector('.kg-tabs [aria-selected="true"]').getAttribute('data-t'); (tt === 'mk' ? muatMk : tt === 'rp' ? muatRp : muatGj)(); if (tt === 'gj') muatBn(); })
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
    var tt = b.getAttribute('data-t'); $('kgMk').hidden = tt !== 'mk'; $('kgKr').hidden = tt !== 'kr'; $('kgGj').hidden = tt !== 'gj'; $('kgRp').hidden = tt !== 'rp'; $('kgNt').hidden = tt !== 'nt';
    if (tt === 'kr') muatKr();
    if (tt === 'gj') { muatGj(); muatBn(); }
    if (tt === 'rp') muatRp();
    if (tt === 'nt') muatNt();
  });
  $('kgPeriode').addEventListener('change', function () { PER = JSON.parse(this.value); FMK = 'semua'; MK = []; $('kgRekap').innerHTML = ''; $('kgStatus').innerHTML = ''; $('kgKurang').innerHTML = ''; lencanaKr(); $('kgSaringMk').hidden = true; muatMk(); });
  $('kgCari').addEventListener('input', gambarMk);
  $('kgBulan').addEventListener('change', function () { BULAN = this.value; FGJ = 'semua'; muatGj(); });
  pasangSaring('kgRekap', 'kgSaringMk', function () { return FMK; }, function (f) { FMK = f; gambarMk(); });
  pasangSaring('kgGjRekap', 'kgSaringGj', function () { return FGJ; }, function (f) { FGJ = f; gambarGj(); });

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
            pesan(''); $('kgPanel').hidden = false; muatMk(); muatKr(); muatRp(); muatBn();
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
