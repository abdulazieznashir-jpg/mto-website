/* Halaman Tim (khusus Owner): undangan pribadi sekali pakai untuk guru, HRD, dan Deal Maker.
 * Data lewat RPC tim_undang_daftar / tim_undang_buat / tim_undang_batal; database memeriksa akun Owner.
 * Semua teks dari database dimasukkan dengan textContent. */
(function () {
  'use strict';
  var SUPABASE_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var NAMA_PERAN = { guru: 'Guru', hrd: 'HRD', dealmaker: 'Deal Maker' };
  var STATUS = { menunggu: 'Menunggu', dipakai: 'Sudah daftar', kedaluwarsa: 'Kedaluwarsa', dibatalkan: 'Dibatalkan' };
  var sb = null, data = null, peran = 'guru', sibuk = false;
  var $ = function (id) { return document.getElementById(id); };

  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function tombol(teks, cls, fn) { var b = el('button', 'btn' + (cls ? ' ' + cls : ''), teks); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function tgl(s) { try { return new Date(s).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' }); } catch (e) { return ''; } }
  function sisaHari(s) { var n = Math.ceil((new Date(s) - Date.now()) / 86400000); return n <= 0 ? 'habis hari ini' : 'sisa ' + n + ' hari'; }
  function pesan(id, t, buruk) { var p = $(id); p.textContent = t || ''; p.className = 'pesan' + (buruk ? ' buruk' : ''); }
  function rpc(n, a) { return sb.rpc(n, a || {}).then(function (r) { if (r.error) throw new Error(r.error.message); return r.data; }); }

  function linkUndangan(x) { return window.location.origin + '/login-' + x.peran + '?u=' + x.token; }
  function teksWa(x) {
    var url = linkUndangan(x);
    if (x.peran === 'guru') {
      return 'Assalamu’alaikum ' + x.nama + '.\n\nSilakan buat akun guru Mahkota Tahfizh Online lewat link pribadi ini. Setelah daftar, daftar murid dan jadwal Anda langsung tampil di akun.\n\n' + url +
        '\n\nLink ini khusus untuk Anda, hanya bisa dipakai sekali, dan berlaku 7 hari. Mohon tidak dibagikan ke orang lain.';
    }
    return 'Assalamu’alaikum ' + x.nama + '.\n\nSilakan buat akun tim Mahkota Tahfizh Online sebagai ' + NAMA_PERAN[x.peran] + ' lewat link pribadi ini:\n\n' + url +
      '\n\nLink ini khusus untuk Anda, hanya bisa dipakai sekali, dan berlaku 7 hari. Mohon tidak dibagikan ke orang lain.';
  }
  function salin(teks, b) {
    var ok = function () { var a = b.textContent; b.textContent = 'Tersalin'; setTimeout(function () { b.textContent = a; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(teks).then(ok, function () { window.prompt('Salin link ini:', teks); });
    else window.prompt('Salin link ini:', teks);
  }
  function tombolKirim(x, wadah) {
    wadah.appendChild(tombol('Salin link', '', function (e) { salin(linkUndangan(x), e.currentTarget); }));
    var wa = el('a', 'btn wa', 'Kirim via WA');
    wa.href = 'https://wa.me/?text=' + encodeURIComponent(teksWa(x)); wa.target = '_blank'; wa.rel = 'noopener';
    wadah.appendChild(wa);
  }

  /* ---------- Buat undangan ---------- */
  function pilihPeran(p) {
    peran = p;
    document.querySelectorAll('.seg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-peran') === p)); });
    $('tmGuru').classList.toggle('hidden', p !== 'guru');
    $('tmNama').classList.toggle('hidden', p === 'guru');
    $('tmCatat').textContent = p === 'guru'
      ? 'Nama guru terkunci di link. Murid dan jadwalnya langsung tersambung ke akun yang dibuat.'
      : 'Siapa pun yang daftar lewat link ini langsung masuk sebagai ' + NAMA_PERAN[p] + ', bukan sebagai murid.' + (p === 'dealmaker' ? ' Giliran chat baru jalan setelah Bapak menyalakannya.' : '');
    $('tmHasil').classList.add('hidden');
    pesan('tmPesan', '');
  }
  function isiGuru() {
    var sel = $('tmGuru'); sel.textContent = '';
    var list = (data && data.guru_belum) || [];
    var o = el('option', '', list.length ? 'Pilih nama guru' : 'Semua guru sudah punya akun'); o.value = ''; sel.appendChild(o);
    list.forEach(function (g) { var op = el('option', '', g.nama); op.value = g.kunci; sel.appendChild(op); });
  }
  function buat(e) {
    e.preventDefault();
    if (sibuk) return;
    var arg = { p_peran: peran };
    if (peran === 'guru') {
      arg.p_guru_kunci = $('tmGuru').value;
      if (!arg.p_guru_kunci) return pesan('tmPesan', 'Pilih nama guru dulu.', true);
    } else {
      arg.p_nama = $('tmNama').value.trim();
      if (arg.p_nama.length < 2) return pesan('tmPesan', 'Tulis nama orang yang diundang.', true);
    }
    sibuk = true; $('tmBuat').disabled = true; pesan('tmPesan', 'Membuat link…');
    rpc('tim_undang_buat', arg).then(function (x) {
      pesan('tmPesan', '');
      var h = $('tmHasil'); h.textContent = ''; h.classList.remove('hidden');
      h.appendChild(el('b', '', 'Link untuk ' + x.nama + ' siap dikirim'));
      h.appendChild(el('code', 'url', linkUndangan(x)));
      var a = el('div', 'aksi'); tombolKirim(x, a); h.appendChild(a);
      $('tmNama').value = '';
      return muat();
    }).catch(function (er) { pesan('tmPesan', er.message, true); })
      .then(function () { sibuk = false; $('tmBuat').disabled = false; });
  }

  /* ---------- Daftar ---------- */
  function renderUndangan() {
    var w = $('tmUndangan'); w.textContent = '';
    var list = (data && data.undangan) || [];
    if (!list.length) { w.appendChild(el('p', 'kosong', 'Belum ada undangan.')); return; }
    list.forEach(function (x) {
      var it = el('div', 'it'), kepala = el('div', 'it-kepala'), kiri = el('div');
      kiri.appendChild(el('b', '', x.nama));
      var ket = NAMA_PERAN[x.peran] + ' · dibuat ' + tgl(x.dibuat_at);
      if (x.status === 'menunggu') ket += ' · ' + sisaHari(x.kedaluwarsa_at);
      if (x.status === 'dipakai') ket += ' · daftar ' + tgl(x.dipakai_at) + (x.dipakai_email ? ' (' + x.dipakai_email + ')' : '');
      kiri.appendChild(el('small', '', ket));
      (x.kesepakatan || []).forEach(function (j) { if (j) kiri.appendChild(el('span', 'bawa', '+ ' + j)); });
      kepala.appendChild(kiri);
      kepala.appendChild(el('span', 'tag ' + x.status, STATUS[x.status] || x.status));
      it.appendChild(kepala);
      if (x.status === 'menunggu' && x.token) {
        var a = el('div', 'aksi'); tombolKirim(x, a);
        a.appendChild(tombol('Batalkan', '', function () {
          if (!window.confirm('Batalkan undangan untuk ' + x.nama + '? Link-nya langsung tidak bisa dipakai.')) return;
          rpc('tim_undang_batal', { p_token: x.token }).then(muat, function (er) { window.alert(er.message); });
        }));
        it.appendChild(a);
      } else if (x.status !== 'dipakai') {
        var b = el('div', 'aksi');
        b.appendChild(tombol('Buat link baru', '', function () {
          var arg = { p_peran: x.peran, p_nama: x.nama };
          if (x.peran === 'guru') {
            var g = ((data && data.guru_belum) || []).filter(function (y) { return y.nama === x.nama; })[0];
            if (!g) return window.alert('Guru ini sudah punya akun atau tidak ditemukan.');
            arg = { p_peran: 'guru', p_guru_kunci: g.kunci };
          }
          rpc('tim_undang_buat', arg).then(muat, function (er) { window.alert(er.message); });
        }));
        it.appendChild(b);
      }
      w.appendChild(it);
    });
  }
  function renderAnggota() {
    var w = $('tmAnggota'); w.textContent = '';
    var a = (data && data.anggota) || {};
    [['guru', 'Guru', (a.guru || []).length + ' dari ' + (a.guru_total || 0) + ' sudah punya akun'],
     ['dealmaker', 'Deal Maker', (a.dealmaker || []).length + ' orang'],
     ['hrd', 'HRD', (a.hrd || []).length + ' orang']].forEach(function (r) {
      var d = el('details', 'ag'), s = el('summary');
      s.appendChild(el('span', '', r[1])); s.appendChild(el('small', '', r[2]));
      d.appendChild(s);
      var nama = a[r[0]] || [];
      if (nama.length) { var ul = el('ul'); nama.forEach(function (n) { ul.appendChild(el('li', '', n)); }); d.appendChild(ul); }
      else d.appendChild(el('p', 'kosong', 'Belum ada.'));
      w.appendChild(d);
    });
  }
  function renderKlaim(list) {
    var kartu = $('tmKlaimKartu'), w = $('tmKlaim'); w.textContent = '';
    kartu.classList.toggle('hidden', !list.length);
    list.forEach(function (x) {
      var it = el('div', 'it'), kepala = el('div', 'it-kepala'), kiri = el('div');
      kiri.appendChild(el('b', '', x.nama));
      kiri.appendChild(el('small', '', x.email + ' · ' + tgl(x.dibuat_at)));
      kepala.appendChild(kiri); kepala.appendChild(el('span', 'tag', 'Menunggu'));
      it.appendChild(kepala);
      var a = el('div', 'aksi');
      var putus = function (setuju) {
        var tanya = setuju ? 'Sambungkan akun ' + x.email + ' ke data guru ' + x.nama + '? Murid dan jadwalnya ikut pindah ke akun ini.' : 'Tolak permintaan ' + x.email + ' sebagai ' + x.nama + '?';
        if (!window.confirm(tanya)) return;
        rpc('guru_klaim_putus', { p_email: x.email, p_setuju: setuju }).then(function () { return muat(); }, function (er) { window.alert(er.message); });
      };
      a.appendChild(tombol('Setujui', 'u', function () { putus(true); }));
      a.appendChild(tombol('Tolak', '', function () { putus(false); }));
      it.appendChild(a);
      w.appendChild(it);
    });
  }
  function muat() {
    rpc('guru_klaim_daftar').then(renderKlaim, function () { /* belum tersedia */ });
    return rpc('tim_undang_daftar').then(function (d) {
      data = d;
      $('tmIsi').classList.remove('hidden'); pesan('tmStatus', '');
      var pilih = $('tmGuru').value; isiGuru(); $('tmGuru').value = pilih;
      renderUndangan(); renderAnggota();
    });
  }

  function mulai() {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    sb.auth.getSession().then(function (r) {
      if (!r.data || !r.data.session) { window.location.replace('login'); return; }
      document.querySelectorAll('.seg button').forEach(function (b) { b.addEventListener('click', function () { pilihPeran(b.getAttribute('data-peran')); }); });
      $('tmForm').addEventListener('submit', buat);
      pilihPeran('guru');
      muat().catch(function (er) {
        pesan('tmStatus', /Owner|Pembina/.test(er.message) ? 'Halaman ini khusus Pembina.' : 'Data belum bisa dimuat: ' + er.message, true);
      });
    });
  }
  var s = document.createElement('script');
  s.src = SUPABASE_JS; s.onload = mulai;
  s.onerror = function () { pesan('tmStatus', 'Layanan belum bisa dimuat. Periksa koneksi lalu muat ulang.', true); };
  document.head.appendChild(s);
})();
