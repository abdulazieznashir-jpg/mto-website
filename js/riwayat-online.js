/* Riwayat online/offline staf untuk satu hari: daftar rentang "Online" dan "Offline" berurutan.
 * Data dari RPC staf_online_riwayat (rentang online); offline dihitung dari celah di antaranya. */
(function () {
  'use strict';
  var GABUNG_MS = 3 * 60000, BATAS_MS = 150000;
  function t(iso) { if (!iso) return null; var d = new Date(String(iso).replace(/(\.\d{3})\d+/, '$1').replace(' ', 'T')); return isNaN(d) ? null : d.getTime(); }
  function jam(ms) {
    try { return new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).replace(':', '.'); }
    catch (e) { return ''; }
  }
  function dur(ms) {
    var m = Math.max(0, Math.round(ms / 60000));
    if (m < 1) return '< 1 mnt';
    return m < 60 ? m + ' mnt' : Math.floor(m / 60) + ' j' + (m % 60 ? ' ' + (m % 60) + ' mnt' : '');
  }
  /* Susun daftar segmen {jenis:'online'|'offline', dari, sampai, berjalan} */
  function segmen(d) {
    var iv = (d.interval || []).map(function (x) { return { a: t(x.mulai), b: t(x.akhir) }; }).filter(function (x) { return x.a != null && x.b != null; });
    var masuk = t(d.masuk_at), pulang = t(d.pulang_at), kini = t(d.sekarang) || Date.now();
    var hasil = [];
    if (!iv.length && masuk == null) return { segs: hasil, kosong: true };
    var awal = masuk != null ? Math.min(masuk, iv.length ? iv[0].a : masuk) : iv[0].a;
    var akhir = pulang != null ? pulang : kini, cur = awal;
    iv.forEach(function (x) {
      if (x.a - cur > GABUNG_MS) hasil.push({ jenis: 'offline', dari: cur, sampai: x.a });
      hasil.push({ jenis: 'online', dari: Math.max(x.a, awal), sampai: x.b });
      cur = Math.max(cur, x.b);
    });
    var last = hasil[hasil.length - 1];
    if (pulang == null) {
      if (kini - cur > BATAS_MS) hasil.push({ jenis: 'offline', dari: cur, sampai: kini, berjalan: true });
      else if (last && last.jenis === 'online') { last.sampai = kini; last.berjalan = true; }
    } else if (pulang - cur > GABUNG_MS) {
      hasil.push({ jenis: 'offline', dari: cur, sampai: pulang });
    }
    return { segs: hasil, kosong: !hasil.length, akhir: akhir };
  }
  function html(d) {
    if (!d) return '<p class="riw-kosong">Riwayat belum bisa dimuat.</p>';
    var s = segmen(d);
    if (s.kosong) return '<p class="riw-kosong">Belum ada riwayat online hari ini.</p>';
    var on = 0, off = 0;
    var baris = s.segs.map(function (g) {
      var ms = g.sampai - g.dari; if (g.jenis === 'online') on += ms; else off += ms;
      return '<li class="riw-' + g.jenis + '"><span class="riw-titik"></span><b>' + (g.jenis === 'online' ? 'Online' : 'Offline') + '</b>' +
        '<span class="riw-jam">' + jam(g.dari) + ' – ' + (g.berjalan ? 'sekarang' : jam(g.sampai)) + '</span><span class="riw-dur">' + dur(ms) + '</span></li>';
    }).join('');
    return '<ul class="riw-daftar">' + baris + '</ul>' +
      '<p class="riw-total">Total online <b>' + dur(on) + '</b> · offline <b>' + dur(off) + '</b> sejak absen masuk. ' +
      'Offline = halaman ditutup atau tidak ada internet.</p>';
  }
  window.MTO_RIWAYAT_ONLINE = { html: html };
})();
