/**
 * Sinkron absensi & tugas dari dashboard admin mahkotatahfizh.com ke Google Sheet "Logbook Admin MTO - v2".
 *
 * Cara pasang (sekali saja, oleh Owner):
 * 1. Buka Google Sheet "Logbook Admin MTO - v2" → menu Ekstensi → Apps Script.
 * 2. Hapus isi Code.gs, tempel seluruh isi file ini, lalu Simpan.
 * 3. Kembali ke Sheet, muat ulang halaman. Muncul menu "MTO Sinkron".
 * 4. MTO Sinkron → Masukkan kunci. Tempel kunci dari dashboard admin (Tim → Sinkron Google Sheet → Buat kunci).
 * 5. MTO Sinkron → Aktifkan sinkron tiap jam. Izinkan akses saat diminta Google.
 *
 * Yang ditulis: dua sheet khusus, "🔄 Web Absensi YYYY-MM" dan "🔄 Web Tugas YYYY-MM".
 * Sheet lain (Absensi manual, Log harian, dll.) tidak disentuh. Kedua sheet ini ditimpa penuh setiap sinkron,
 * jadi jangan mengetik manual di sana.
 */
var MTO_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co/rest/v1/rpc/logbook_ekspor';
var MTO_ANON = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('MTO Sinkron')
    .addItem('Sinkron sekarang', 'mtoSinkron')
    .addItem('Masukkan kunci', 'mtoMasukkanKunci')
    .addItem('Aktifkan sinkron tiap jam', 'mtoAktifkan')
    .addItem('Matikan sinkron otomatis', 'mtoMatikan')
    .addToUi();
}

function mtoMasukkanKunci() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Kunci sinkron', 'Tempel kunci dari dashboard admin (diawali mto_).', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var k = String(r.getResponseText() || '').trim();
  if (!/^mto_[0-9a-f]{48}$/.test(k)) { ui.alert('Format kunci tidak dikenali. Salin ulang dari dashboard.'); return; }
  PropertiesService.getScriptProperties().setProperty('MTO_KUNCI', k);
  ui.alert('Kunci tersimpan. Pilih "Sinkron sekarang" untuk mencoba.');
}

function mtoAktifkan() {
  mtoMatikan();
  ScriptApp.newTrigger('mtoSinkron').timeBased().everyHours(1).create();
  SpreadsheetApp.getActive().toast('Sinkron otomatis aktif (tiap jam).', 'MTO Sinkron');
}

function mtoMatikan() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'mtoSinkron') ScriptApp.deleteTrigger(t);
  });
}

function mtoAmbil_(kunci, bulan) {
  var res = UrlFetchApp.fetch(MTO_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { apikey: MTO_ANON },
    payload: JSON.stringify({ p_kunci: kunci, p_bulan: bulan }),
    muteHttpExceptions: true
  });
  var kode = res.getResponseCode();
  var teks = res.getContentText();
  if (kode !== 200) {
    var pesan = teks;
    try { pesan = JSON.parse(teks).message || teks; } catch (e) {}
    throw new Error('Sinkron gagal (' + kode + '): ' + pesan);
  }
  return JSON.parse(teks);
}

function mtoTulis_(nama, judul, kolom, baris, dibuat) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(nama) || ss.insertSheet(nama);
  sh.clearContents();
  sh.getRange(1, 1).setValue(judul + ' · diperbarui ' + dibuat + ' WIB · jangan diketik manual, akan ditimpa');
  sh.getRange(2, 1, 1, kolom.length).setValues([kolom]).setFontWeight('bold');
  if (baris.length) sh.getRange(3, 1, baris.length, kolom.length).setValues(baris);
  sh.setFrozenRows(2);
}

function mtoSinkronBulan_(kunci, bulan) {
  var d = mtoAmbil_(kunci, bulan);
  mtoTulis_('🔄 Web Absensi ' + d.bulan, 'Absensi dari dashboard admin',
    ['Nama', 'Tanggal', 'Kode', 'Masuk', 'Pulang', 'Jadwal masuk', 'Selisih masuk (menit)', 'Ketepatan', 'Catatan'],
    d.absensi, d.dibuat);
  mtoTulis_('🔄 Web Tugas ' + d.bulan, 'Status tugas dari dashboard admin',
    ['Tanggal', 'Nama Task', 'Kategori', 'PIC', 'Status', 'Catatan / Kendala', 'Jam mulai', 'Jam selesai', 'Siklus'],
    d.tugas, d.dibuat);
  return d;
}

function mtoSinkron() {
  var kunci = PropertiesService.getScriptProperties().getProperty('MTO_KUNCI');
  if (!kunci) throw new Error('Kunci belum dimasukkan. Pilih MTO Sinkron → Masukkan kunci.');
  var tz = 'Asia/Jakarta';
  var sekarang = new Date();
  var d = mtoSinkronBulan_(kunci, Utilities.formatDate(sekarang, tz, 'yyyy-MM-dd'));
  // Tiga hari pertama tiap bulan, bulan lalu ikut diperbarui agar hari-hari terakhirnya lengkap.
  if (Number(Utilities.formatDate(sekarang, tz, 'd')) <= 3) {
    var lalu = new Date(sekarang.getTime() - 5 * 24 * 3600 * 1000);
    mtoSinkronBulan_(kunci, Utilities.formatDate(lalu, tz, 'yyyy-MM-dd'));
  }
  try { SpreadsheetApp.getActive().toast('Sinkron selesai: ' + d.absensi.length + ' baris absensi, ' + d.tugas.length + ' baris tugas.', 'MTO Sinkron'); } catch (e) {}
}
