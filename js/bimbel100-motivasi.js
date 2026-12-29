/* Kata penyemangat Bimbel 100. Konsepnya: pantang menyerah, terus berlatih sampai nilainya 100.
 * Aturan menulis kalimat baru:
 *   - puji USAHA dan CARA (mencoba, teliti, tidak menyerah), bukan "kamu pintar";
 *   - saat salah: tidak menyalahkan, beri satu langkah berikutnya;
 *   - pendek, bisa dibaca anak kelas 2;
 *   - tulisan sendiri. Jangan menaruh kutipan atas nama tokoh atau hadis tanpa sumber yang sudah diperiksa.
 * Dipakai oleh js/bimbel100-kuis.js, js/bimbel100-mtk.js, js/bimbel100-game.js. */
(function () {
  'use strict';
  var KATA = {
    /* soal pertama */
    mulai: [
      'Bismillah, ayo kita mulai!', 'Pelan-pelan saja, yang penting teliti.', 'Baca soalnya sampai habis, lalu jawab.', 'Targetmu 100. Satu soal demi satu soal.',
      'Siap? Tarik napas, lalu mulai.', 'Tidak usah buru-buru, tidak ada batas waktu.', 'Setiap latihan membuatmu makin terbiasa.', 'Ayo, coba yang terbaik hari ini!',
      'Salah itu boleh. Menyerah yang jangan.', 'Langkah pertama sudah kamu ambil. Lanjut!', 'Niatkan belajar, semoga Allah mudahkan.', 'Kamu datang untuk berlatih. Itu sudah bagus.',
      'Pikirkan dulu, baru jawab.', 'Satu soal saja dulu. Kamu bisa mulai.', 'Hari ini kita kejar 100, ya!'
    ],
    /* benar pada percobaan pertama */
    benar: [
      'Benar! Kamu teliti.', 'Tepat! Usahamu kelihatan.', 'Betul! Caramu sudah pas.', 'Alhamdulillah, benar!', 'Benar! Terus seperti itu.',
      'Yes, tepat! Latihanmu berbuah.', 'Betul! Kamu membaca soalnya baik-baik.', 'Benar! Satu langkah lebih dekat ke 100.', 'Tepat sekali! Lanjutkan.', 'Bagus, kamu menghitung dengan sabar.',
      'Benar! Pertahankan telitimu.', 'Mantap, jawabanmu tepat.', 'Betul! Kamu tidak terburu-buru.', 'Benar! Poinmu bertambah.', 'Hebat usahanya, jawabannya tepat.',
      'Tepat! Cara berpikirmu jalan.', 'Benar! Ayo ke soal berikutnya.', 'Betul! Kamu sedang maju.', 'Jawabanmu pas. Teruskan!', 'Benar! Latihanmu tidak sia-sia.'
    ],
    /* tiga jawaban benar atau lebih berturut-turut */
    beruntun: [
      'Benar beruntun! Jaga telitimu.', 'Wah, deretan benarmu makin panjang!', 'Kamu sedang fokus sekali. Lanjut!', 'Benar lagi! Tetap pelan dan pasti.',
      'Berturut-turut benar. Usahamu terasa!', 'Terus begini, 100 makin dekat.', 'Benar lagi! Jangan lengah, ya.', 'Konsentrasimu bagus sekali.',
      'Satu demi satu kamu taklukkan.', 'Benar lagi! Ini hasil sabar berlatih.', 'Alhamdulillah, benar terus. Pertahankan!', 'Fokusmu kuat. Teruskan!'
    ],
    /* salah pertama, masih boleh mencoba lagi */
    salahPertama: [
      'Belum tepat. Coba sekali lagi, ya.', 'Hampir! Lihat soalnya sekali lagi.', 'Tidak apa-apa. Coba dengan lebih pelan.', 'Belum. Kamu masih punya kesempatan.',
      'Salah itu bagian dari belajar. Ayo lagi!', 'Belum pas. Hitung ulang pelan-pelan.', 'Jangan berhenti di sini. Coba lagi!', 'Belum tepat, tapi kamu sudah berani mencoba.',
      'Ayo periksa lagi. Kamu bisa menemukannya.', 'Belum. Coba cara lain.', 'Tenang dulu, lalu coba lagi.', 'Sedikit lagi. Baca sekali lagi.',
      'Belum kena. Satu percobaan lagi!', 'Kesalahan ini membantumu belajar.', 'Belum. Yang penting kamu tidak menyerah.', 'Coba hitung satu per satu.',
      'Belum tepat. Tarik napas, ulangi.', 'Tidak semua langsung bisa. Coba lagi.', 'Belum. Cari bagian yang terlewat.', 'Ayo, kesempatan kedua untukmu!'
    ],
    /* salah lagi: jawabannya dibuka */
    salahKedua: [
      'Tidak apa-apa. Sekarang kita pelajari bersama.', 'Simpan jawabannya di ingatan, nanti kita coba lagi.', 'Yang ini memang menantang. Baca penjelasannya.', 'Belum berhasil, bukan berarti tidak bisa.',
      'Sekarang kamu jadi tahu caranya.', 'Soal ini akan kamu taklukkan di putaran perbaikan.', 'Pahami dulu, hafalnya menyusul.', 'Kamu tetap mencoba. Itu gigih.',
      'Lihat caranya, lalu lanjut. Jangan sedih.', 'Belajar memang begitu: coba, salah, paham.', 'Tidak apa. Nilaimu masih bisa jadi 100.', 'Ingat caranya, nanti kamu ulangi.',
      'Sulit hari ini bisa jadi mudah besok.', 'Penjelasan ini hadiah untuk usahamu.', 'Lanjut dulu, nanti kita balas soal ini.'
    ],
    /* benar pada percobaan kedua */
    bangkit: [
      'Nah, bisa! Karena kamu tidak menyerah.', 'Betul! Mencoba lagi itu berhasil.', 'Kamu bangkit dan berhasil!', 'Benar! Kegigihanmu terbayar.',
      'Alhamdulillah, akhirnya tepat.', 'Lihat? Sekali lagi mencoba, jadi bisa.', 'Betul! Kamu memperbaiki sendiri.', 'Itu baru pantang menyerah!',
      'Benar! Tadi belum, sekarang sudah.', 'Kamu belajar dari yang salah. Bagus!', 'Berhasil! Sabar itu membantu.', 'Tepat! Usaha keduamu manjur.'
    ],
    /* di tengah latihan */
    setengah: [
      'Sudah setengah jalan. Terus!', 'Kamu sudah jauh. Jangan berhenti.', 'Setengah lagi menuju garis akhir.', 'Masih semangat? Ayo lanjut.',
      'Separuh sudah lewat. Tetap teliti.', 'Capek sedikit wajar. Teruskan pelan-pelan.', 'Kamu bertahan sampai sini. Bagus!', 'Tinggal setengah. Pasti sampai.',
      'Jaga semangatmu sampai selesai.', 'Sedikit demi sedikit, selesai juga.'
    ],
    /* soal terakhir */
    terakhir: [
      'Soal terakhir! Selesaikan dengan teliti.', 'Tinggal satu lagi!', 'Garis akhir sudah kelihatan.', 'Satu lagi. Jangan buru-buru.',
      'Penutupnya harus yang terbaik.', 'Ayo, tuntaskan!', 'Satu soal lagi, kamu hampir selesai.', 'Terakhir! Fokus sebentar lagi.',
      'Tuntaskan yang sudah kamu mulai.', 'Sedikit lagi, lalu lihat nilaimu.'
    ],
    nilai100: [
      'Nilai 100! Kamu tidak menyerah sampai tuntas.', 'MasyaAllah, 100! Latihanmu berhasil.', '100! Semua soal kamu taklukkan.', 'Sempurna! Ini buah dari usahamu.',
      'Alhamdulillah, 100!', '100! Ketelitianmu luar biasa.', 'Target tercapai. Nilai 100!', '100! Kamu berjuang sampai akhir.',
      'Nilai penuh! Simpan semangat ini.', '100! Siap untuk tantangan berikutnya?', 'Kamu sampai di 100. Jaga kebiasaan berlatih.', '100! Kerja kerasmu terlihat.',
      'Tuntas 100! Bersyukur, lalu lanjut.', '100! Sabar dan teliti membawamu ke sini.', 'Selesai dengan 100. Terus rendah hati dan rajin.'
    ],
    /* 80 sampai 99 */
    hampir: [
      'Sedikit lagi 100!', 'Tinggal sedikit. Ayo perbaiki!', 'Nyaris sempurna. Jangan berhenti di sini.', 'Kamu dekat sekali dengan 100.',
      'Bagus! Sisa yang salah tinggal sedikit.', 'Satu dorongan lagi, sampai 100.', 'Hampir! Balas soal yang meleset.', 'Sudah tinggi, masih bisa lebih.',
      'Jangan puas dulu, 100 menunggu.', 'Kamu bisa menutup selisihnya.', 'Perbaiki sedikit, jadi penuh.', 'Usahamu besar. Lengkapi sampai 100.',
      'Tinggal selangkah. Teruskan!', 'Ayo, rapikan yang tersisa.', 'Hebat usahanya. Sekarang kejar 100.'
    ],
    /* 60 sampai 79 */
    tengah: [
      'Sudah banyak yang benar. Ayo tambah!', 'Lumayan! Sekarang perbaiki yang salah.', 'Kamu sudah paham sebagian. Lengkapi.', 'Masih bisa naik. Jangan menyerah.',
      'Separuh lebih sudah kamu kuasai.', 'Ulangi yang salah, nilaimu naik.', 'Langkahmu benar. Teruskan sampai 100.', 'Belum selesai perjuangannya. Ayo!',
      'Setiap soal yang diperbaiki menambah nilaimu.', 'Kamu di jalan yang baik.', 'Coba lagi, pasti lebih tinggi.', 'Nilai ini awal, bukan akhir.',
      'Yang salah itu daftar latihanmu.', 'Pelan-pelan naik sampai 100.', 'Ayo, buktikan kamu bisa memperbaikinya.'
    ],
    /* di bawah 60 */
    rendah: [
      'Tidak apa-apa. Ini baru percobaan.', 'Jangan sedih. Nilai bisa naik.', 'Yang penting kamu mau mencoba lagi.', 'Semua orang pernah kesulitan. Terus berlatih.',
      'Mulai dari sini, naik sedikit demi sedikit.', 'Kamu belum selesai. Ayo ulangi.', 'Lihat contohnya lagi, lalu coba lagi.', 'Sulit itu tanda kamu sedang belajar.',
      'Jangan menyerah. 100 masih bisa dikejar.', 'Satu soal yang diperbaiki sudah kemajuan.', 'Minta ditemani kalau perlu. Belajar bersama itu asyik.', 'Istirahat sebentar boleh, berhenti jangan.',
      'Kamu berani menyelesaikan. Itu modal besar.', 'Ayo coba lagi dengan lebih pelan.', 'Bersama kesulitan ada kemudahan. Ayo terus.'
    ],
    /* mulai putaran memperbaiki yang salah */
    perbaikan: [
      'Ini kesempatanmu menaikkan nilai.', 'Kita kerjakan lagi yang belum tepat.', 'Memperbaiki itu tanda pejuang.', 'Sekarang kamu sudah lebih siap.',
      'Ingat penjelasannya, lalu jawab.', 'Satu per satu, kita tuntaskan.', 'Ayo balas soal yang tadi!', 'Tujuannya 100. Kamu bisa menuju ke sana.',
      'Tidak malu mengulang. Itu cara belajar.', 'Pelan saja, yang penting paham.', 'Yang tadi salah, sekarang kita coba benarkan.', 'Putaran perbaikan dimulai. Semangat!'
    ],
    /* nilai naik setelah perbaikan, belum 100 */
    naik: [
      'Nilaimu naik! Teruskan.', 'Ada kemajuan. Ayo sekali lagi.', 'Lebih tinggi dari tadi. Bagus!', 'Usahamu menaikkan nilai.',
      'Naik! Sisa soalnya makin sedikit.', 'Kamu bergerak maju. Jangan berhenti.', 'Lihat, mengulang itu berguna.', 'Tinggal yang ini. Kamu bisa.',
      'Makin dekat ke 100!', 'Sedikit naik tetap berarti.'
    ],
    /* mau berhenti di tengah latihan */
    keluar: [
      'Kamu pasti bisa. Yakin mau berhenti?', 'Masih ada soal yang menunggumu.', 'Sayang kalau berhenti sekarang.', 'Selesaikan dulu, yuk. Kamu mampu.',
      'Istirahat sebentar boleh. Mau keluar sekarang?', 'Perjuanganmu belum selesai.', 'Nilai putaran ini belum tersimpan.', 'Coba satu soal lagi dulu, mau?',
      'Pejuang biasanya menuntaskan. Tetap keluar?', 'Kalau keluar, latihan ini diulang dari awal.'
    ],
    /* datang lagi ke bagian yang belum 100 */
    kembali: [
      'Selamat datang lagi. Ayo kejar 100!', 'Kamu kembali. Itu tanda pantang menyerah.', 'Tadinya belum 100, sekarang coba lagi.', 'Lanjutkan perjuanganmu di sini.',
      'Nilai lamamu bisa kamu kalahkan.', 'Coba dulu gambarnya, lalu latihan.', 'Sekali lagi, siapa tahu jadi 100.', 'Kamu sudah pernah mencoba. Sekarang lebih siap.',
      'Bagian ini menunggumu sampai tuntas.', 'Ayo ukir nilai yang lebih tinggi.', 'Berlatih lagi membuatmu makin lancar.', 'Belum 100 artinya masih ada petualangan.'
    ],
    /* salah saat bermain game */
    salahGame: [
      'Tidak apa, coba lagi!', 'Belum pas. Kamu pasti temukan.', 'Perhatikan lagi, ya.', 'Jangan menyerah, lanjut!', 'Pelan-pelan saja.',
      'Hampir! Coba yang lain.', 'Ingat-ingat lagi, kamu bisa.', 'Salah sekali, belajar sekali.', 'Ayo, coba sekali lagi!', 'Tetap semangat!'
    ]
  };

  var kantong = {};
  /* Ambil acak tanpa mengulang sampai semua kalimat di kelompok itu terpakai */
  function pilih(k) {
    if (!KATA[k]) return '';
    if (!kantong[k] || !kantong[k].length) {
      var a = KATA[k].slice();
      for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
      kantong[k] = a;
    }
    return kantong[k].pop();
  }
  /* Nilai 0-100. 100 hanya kalau semuanya benar (199 dari 200 tetap 99). */
  function nilai(benar, total) { return !total ? 0 : benar >= total ? 100 : Math.min(99, Math.round(benar / total * 100)); }
  function kelompokNilai(n) { return n >= 100 ? 'nilai100' : n >= 80 ? 'hampir' : n >= 60 ? 'tengah' : 'rendah'; }
  /* Kalimat di atas soal ke-i (dari 0) dari n soal; kosong di soal lain supaya tidak bising */
  function diSoal(i, n) { return i === 0 ? pilih('mulai') : i === n - 1 ? pilih('terakhir') : i === Math.floor(n / 2) ? pilih('setengah') : ''; }

  window.MTO_SEMANGAT = { pilih: pilih, nilai: nilai, kelompokNilai: kelompokNilai, diSoal: diSoal, _kata: KATA };
})();
