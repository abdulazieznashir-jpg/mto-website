/* Halaman Keuangan (Finance + Pembina): mukafaah pengajar, gaji tim, rekening, dan centang transfer.
 * Semua data lewat RPC SECURITY DEFINER yang memeriksa akses di database (_boleh_keuangan). */
(function () {
  var URL_SB = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var KUNCI = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var JS_SB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var $ = function (id) { return document.getElementById(id); };
  var sb, REK = {}, MK = [], GJ = [], PER = null, BULAN = '', OWNER = false;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rp(n) { return n == null ? '—' : Number(n).toLocaleString('id-ID'); }
  function tgl(s) { try { return new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return s || ''; } }
  function pesan(t, buruk) { var p = $('kgPesan'); p.hidden = !t; p.textContent = t || ''; p.className = 'kg-pesan' + (buruk ? ' bad' : ''); }
  function rpc(n, a) { return sb.rpc(n, a || {}).then(function (r) { if (r.error) throw new Error(r.error.message); return r.data; }); }
  function hariIni() { var d = new Date(Date.now() + 7 * 3600e3); return d.toISOString().slice(0, 10); }

  function rekCell(email, nama) {
    var r = REK[email];
    return (r ? '<td data-label="Bank">' + esc(r.bank) + '</td><td data-label="No. rekening" class="kg-rek">' + esc(r.no_rek) + ' <button type="button" class="kg-mini" data-rek="' + esc(email) + '" data-nama="' + esc(nama) + '">Ubah</button></td>'
      : '<td data-label="Bank"><span class="kg-kosong">⚠ Kosong</span></td><td data-label="No. rekening"><button type="button" class="kg-mini" data-rek="' + esc(email) + '" data-nama="' + esc(nama) + '">Isi rekening</button></td>');
  }

  /* ---------- Mukafaah ---------- */
  function muatMk() {
    if (!PER) return;
    $('kgMkBody').innerHTML = '<tr><td colspan="10">Memuat…</td></tr>';
    Promise.all([rpc('admin_mukafaah', { p_periode: PER.periode, p_gel: PER.gelombang }), rpc('keu_rekening_daftar')]).then(function (x) {
      MK = x[0] || []; REK = x[1] || {}; gambarMk();
    }).catch(function (e) { $('kgMkBody').innerHTML = '<tr><td colspan="10" class="kg-kosong">' + esc(e.message) + '</td></tr>'; });
  }
  function gambarMk() {
    var q = ($('kgCari').value || '').toLowerCase();
    var tot = 0, lunas = 0, peserta = 0, n = 0;
    MK.forEach(function (g) { var d = g.data || {}; tot += d.total || 0; peserta += (d.rincian || []).length; n++; if (d.bayar && d.bayar.status === 'lunas') lunas += d.total || 0; });
    $('kgRekap').innerHTML = '<div><small>Jumlah pengajar</small><b>' + n + '</b></div><div><small>Total peserta</small><b>' + peserta + '</b></div>' +
      '<div class="total"><small>Total gaji yang harus dibayar</small><b>Rp' + rp(tot) + '</b></div><div class="ok"><small>Sudah disalurkan</small><b>Rp' + rp(lunas) + '</b></div><div class="belum"><small>Belum disalurkan</small><b>Rp' + rp(tot - lunas) + '</b></div>';
    var no = 0;
    $('kgMkBody').innerHTML = MK.filter(function (g) { return !q || (g.nama || '').toLowerCase().indexOf(q) !== -1; }).map(function (g) {
      var d = g.data || {}, b = d.bayar, ok = b && b.status === 'lunas';
      no++;
      return '<tr class="' + (ok ? 'lunas' : '') + ((d.total || 0) === 0 ? ' nol' : '') + '"><td class="k-no" data-label="No">' + no + '</td><td class="k-nama" data-label="Nama">' + esc(g.nama) + '</td>' +
        '<td data-label="Kategori">' + (/^l/i.test(g.jk || '') ? 'Ikhwan' : (/^p/i.test(g.jk || '') ? 'Akhwat' : '—')) + '</td>' +
        '<td data-label="Skema">' + (g.skema ? '<span class="kg-skema ' + esc(g.skema) + '">' + (g.skema === 'baru' ? 'Baru' : 'Lama') + '</span>' : '—') + '</td>' +
        '<td class="k-n" data-label="Peserta">' + (d.rincian || []).length + '</td><td class="k-n" data-label="Total gaji">Rp' + rp(d.total || 0) + '</td>' +
        rekCell(g.email, g.nama) +
        '<td class="k-stat" data-label="Status penyaluran"><label class="kg-cek"><input type="checkbox" data-bayar="' + esc(g.email) + '"' + (ok ? ' checked' : '') + ((d.total || 0) === 0 ? ' disabled' : '') + '> ' + (ok ? 'Sudah ditransfer' : 'Belum') + '</label></td>' +
        '<td data-label="Tanggal">' + (ok && b.dibayar_tgl ? esc(tgl(b.dibayar_tgl)) : '—') + '</td></tr>';
    }).join('') || '<tr><td colspan="10">Belum ada pengajar di periode ini.</td></tr>';
  }
  $('kgMkBody').addEventListener('change', function (e) {
    var c = e.target.closest('[data-bayar]'); if (!c) return;
    var email = c.getAttribute('data-bayar'), g = MK.filter(function (x) { return x.email === email; })[0]; if (!g) return;
    c.disabled = true;
    rpc('admin_mukafaah_bayar', { p_email: email, p_periode: PER.periode, p_gel: PER.gelombang, p_status: c.checked ? 'lunas' : 'dijadwalkan', p_jumlah: g.data.total, p_tgl: c.checked ? hariIni() : null, p_catatan: null })
      .then(function () { pesan(''); muatMk(); }).catch(function (er) { c.checked = !c.checked; c.disabled = false; pesan(er.message, true); });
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
    $('kgGjRekap').innerHTML = '<div><small>Jumlah tim</small><b>' + GJ.length + '</b></div><div class="total"><small>Total gaji bulan ini</small><b>Rp' + rp(tot) + '</b></div><div class="ok"><small>Sudah disalurkan</small><b>Rp' + rp(lunas) + '</b></div><div class="belum"><small>Belum disalurkan</small><b>Rp' + rp(tot - lunas) + '</b></div>';
    $('kgGjBody').innerHTML = GJ.map(function (s, i) {
      var b = s.bayar, ok = b && b.status === 'lunas';
      return '<tr class="' + (ok ? 'lunas' : '') + '"><td class="k-no" data-label="No">' + (i + 1) + '</td><td class="k-nama" data-label="Nama">' + esc(s.nama) + '</td><td data-label="Peran">' + esc(PERAN[s.peran] || s.peran) + '</td>' +
        '<td class="k-n" data-label="Gaji bulanan">' + (s.gaji == null ? '<span class="kg-kosong">Belum diatur</span>' : 'Rp' + rp(s.gaji)) + (OWNER ? ' <button type="button" class="kg-mini" data-gaji="' + esc(s.email) + '">Atur</button>' : '') + '</td>' +
        rekCell(s.email, s.nama) +
        '<td class="k-stat" data-label="Status penyaluran"><label class="kg-cek"><input type="checkbox" data-gj="' + esc(s.email) + '"' + (ok ? ' checked' : '') + (s.gaji ? '' : ' disabled') + '> ' + (ok ? 'Sudah ditransfer' : 'Belum') + '</label></td>' +
        '<td data-label="Tanggal">' + (ok && b.dibayar_tgl ? esc(tgl(b.dibayar_tgl)) : '—') + '</td></tr>';
    }).join('') || '<tr><td colspan="8">Belum ada anggota tim.</td></tr>';
  }
  $('kgGjBody').addEventListener('change', function (e) {
    var c = e.target.closest('[data-gj]'); if (!c) return; c.disabled = true;
    rpc('keu_gaji_bayar', { p_email: c.getAttribute('data-gj'), p_bulan: BULAN, p_status: c.checked ? 'lunas' : 'dijadwalkan', p_tgl: c.checked ? hariIni() : null })
      .then(function () { pesan(''); muatGj(); }).catch(function (er) { c.checked = !c.checked; c.disabled = false; pesan(er.message, true); });
  });
  $('kgGjBody').addEventListener('click', function (e) {
    var t = e.target.closest('[data-gaji]'); if (!t) return;
    var v = window.prompt('Gaji bulanan (Rp, angka saja). Kosongkan untuk menghapus.', '');
    if (v === null) return;
    var n = v.trim() === '' ? null : parseInt(v.replace(/\D/g, ''), 10);
    rpc('keu_gaji_atur', { p_email: t.getAttribute('data-gaji'), p_jumlah: n }).then(muatGj).catch(function (er) { pesan(er.message, true); });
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
      .then(function () { $('kgRek').close(); (document.querySelector('.kg-tabs [aria-selected="true"]').getAttribute('data-t') === 'mk' ? muatMk : muatGj)(); })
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
    var tt = b.getAttribute('data-t'); $('kgMk').hidden = tt !== 'mk'; $('kgGj').hidden = tt !== 'gj'; $('kgNt').hidden = tt !== 'nt';
    if (tt === 'gj') muatGj();
    if (tt === 'nt') muatNt();
  });
  $('kgPeriode').addEventListener('change', function () { PER = JSON.parse(this.value); muatMk(); });
  $('kgCari').addEventListener('input', gambarMk);
  $('kgBulan').addEventListener('change', function () { BULAN = this.value; muatGj(); });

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
          PER = p && p[0] ? p[0] : null;
          var d = new Date(Date.now() + 7 * 3600e3); BULAN = d.toISOString().slice(0, 7); $('kgBulan').value = BULAN;
          pesan(''); $('kgPanel').hidden = false; muatMk();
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
