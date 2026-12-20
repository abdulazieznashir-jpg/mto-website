/* Materi + soal Bimbel 100. Sumber: video "Leo si Penjaga Alam - Hari Konservasi Satwa Liar".
 * s(bagian, soal, [A,B,C,D], kunci, cek)
 *   kunci : 0=A 1=B 2=C 3=D, atau null bila kunci jawaban belum dipastikan (soal itu TIDAK ditampilkan sampai kuncinya diisi).
 *   cek   : true bila kunci masih tebakan terpelajar. Soal ber-cek TIDAK ditampilkan ke anak sampai dicocokkan dengan video
 *           (lalu hapus ", true" di soal itu). Ubah TAMPILKAN_CEK ke true hanya untuk uji coba. */
(function () {
  function s(b, q, o, k, cek) { return { b: b, q: q, o: o, k: k, cek: !!cek }; }
  window.BIMBEL100_DATA = {
    TAMPILKAN_CEK: false,
    judul: 'Hari Konservasi Satwa Liar',
    seri: 'Leo si Penjaga Alam',
    video: 'M9M4aiWFQG0',
    durasi: '21 menit',
    bagian: ['Gajah Semak Afrika', 'Harimau Malaya', 'Badak Putih Selatan'],
    soal: [
      s(0, 'Siapa Ranger Kecil yang pertama kali menemukan dua ekor anak gajah sedang bermain di sungai?', ['Zumi', 'Jane', 'Joy', 'Hero'], null),
      s(0, 'Apa nama spesies gajah yang ditemukan dalam misi pertama?', ['Gajah Hutan Asia', 'Gajah Semak Afrika', 'Gajah Sumatera', 'Gajah Kerdil Kalimantan'], 1),
      s(0, 'Berapa rata-rata berat maksimal gajah semak Afrika yang disebutkan dalam video?', ['3.000 kg', '4.500 kg', '6.000 kg', '8.000 kg'], 2, true),
      s(0, 'Berapa rata-rata tinggi maksimal gajah semak Afrika menurut video tersebut?', ['2,3 meter', '3,3 meter', '4,3 meter', '5,3 meter'], 1, true),
      s(0, 'Apa saja tiga bagian tubuh utama yang menjadi ciri khas gajah?', ['Belalai, telinga lebar, dan taring gading', 'Belalai, tanduk tajam, dan ekor panjang', 'Telinga lebar, cakar tajam, dan surai tebal', 'Taring gading, kulit bersisik, dan punuk'], 0),
      s(0, 'Apa fungsi utama dari telinga besar yang dimiliki gajah?', ['Untuk berenang lebih cepat', 'Untuk mendengar suara dari dalam tanah', 'Untuk membantu tubuh tetap dingin dengan mengepakkannya', 'Untuk menakuti burung pemangsa'], 2),
      s(0, 'Apa nama kendaraan yang diaktifkan Leo dan Katy untuk berangkat menyelamatkan gajah?', ['Ranger Car 1', 'Platypus 1', 'Gajah Jet 1', 'Safari Truck'], 1),
      s(0, 'Siapa di antara kedua anak gajah bersaudara yang sedang bersedih?', ['Si kakak', 'Si adik', 'Keduanya sedih', 'Tidak ada yang sedih'], 1),
      s(0, 'Mengapa si adik gajah terlihat bersedih?', ['Ia kehilangan mainannya di sungai', 'Ia lapar dan tidak menemukan rumput', 'Ia belum tahu cara menggunakan belalainya sehebat kakaknya', 'Telinganya terluka'], 2),
      s(0, 'Berikut ini adalah fungsi belalai gajah menurut Ranger Rocky, KECUALI...', ['Mengendus', 'Mengambil makanan', 'Mandi pasir', 'Terbang di udara'], 3),
      s(0, 'Bagaimana cara gajah minum menggunakan belalainya?', ['Langsung menelan air lewat lubang belalai', 'Menghisap air lalu menyemprotkannya ke dalam mulut', 'Menampung air di telinga lalu meminumnya', 'Memercikkan air ke atas punggung'], 1),
      s(0, 'Seperti apa bentuk ujung belalai gajah Afrika?', ['Seperti satu kait besar', 'Seperti dua jari', 'Seperti sendok lebar', 'Seperti capit kepiting'], 1),
      s(0, 'Apa kegunaan ujung belalai gajah Afrika yang berbentuk seperti dua jari?', ['Untuk menggali tanah yang keras', 'Untuk mengambil benda-benda yang lebih kecil', 'Untuk mematahkan batang pohon besar', 'Untuk menggaruk telinga'], 1),
      s(0, 'Apa nama latihan yang dibuat Leo untuk membantu si adik gajah belajar?', ['Akademi Gajah Pintar', 'Sekolah Pelatihan Belalai', 'Kelas Menyelam Sungai', 'Latihan Kekuatan Gading'], 1),
      s(0, 'Apa pelajaran pertama di Sekolah Pelatihan Belalai?', ['Berlari cepat', 'Mencengkeram untuk mengangkat benda dengan melingkarkan belalai', 'Menyemprotkan pasir ke tubuh', 'Berenang melintasi sungai'], 1, true),
      s(0, 'Benda apa yang digunakan Leo untuk mencontohkan cara menyedot air pada pelajaran kedua?', ['Selang taman', 'Botol minum', 'Sedotan', 'Ember'], 2, true),
      s(0, 'Masalah apa yang terjadi pada salah satu gajah setelah latihan menyedot air?', ['Ia tertidur di bawah pohon', 'Ia terperangkap di dalam sebuah lubang', 'Ia tersesat di dalam gua', 'Ia kehilangan belalainya'], 1),
      s(0, 'Mengapa usaha pertama menarik gajah menggunakan Platypus 1 gagal?', ['Talinya putus', 'Gajahnya terlalu berat dan Platypus 1 tidak cukup kuat', 'Mesin kendaraan mati', 'Air sungai meluap'], 1, true),
      s(0, 'Ide cerdas apa yang digunakan untuk membantu gajah keluar dari lubang?', ['Menggali terowongan di samping lubang', 'Mengisi lubang dengan air agar gajah bisa berenang keluar', 'Menaruh batang pohon sebagai tangga', 'Mendorongnya dari bawah menggunakan batu'], 1, true),
      s(0, 'Bagaimana cara lubang tersebut bisa terisi air dalam waktu singkat?', ['Hujan turun sangat deras', 'Si gajah memanggil bala bantuan kawanan gajah lain untuk menyemprotkan air', 'Leo membendung sungai besar', 'Jane membawa pipa dari markas'], 1, true),

      s(1, 'Siapa dua anak yang sedang berkemah saat cerita kedua dimulai?', ['Leo dan Katy', 'Zari dan Farah', 'Jane dan Zumi', 'Arif dan Budi'], 1),
      s(1, 'Monster dongeng apa yang diceritakan untuk menakut-nakuti di area perkemahan?', ['Naga Merah', 'Tyrannosaurus Transylvania', 'Serigala Hutan', 'Beruang Raksasa'], 1, true),
      s(1, 'Alat apa yang diuji Katy untuk melihat hewan yang keluar di malam hari?', ['Teropong jarak jauh', 'Kamera penglihatan malam yang diaktifkan gerakan', 'Mikrofon bawah tanah', 'Radar cuaca'], 1, true),
      s(1, 'Anak hewan apa yang ditemukan Zari dan Farah di dekat area perkemahan?', ['Anak singa', 'Anak macan tutul', 'Anak harimau Malaya', 'Anak beruang madu'], 2),
      s(1, 'Di wilayah mana saja harimau Malaya hidup?', ['Semenanjung Malaya dan sebagian wilayah Thailand', 'Gurun Sahara dan Mesir', 'Pegunungan Himalaya dan Tibet', 'Hutan Amazon di Brasil'], 0),
      s(1, 'Harimau Malaya bersifat "soliter". Apa artinya?', ['Selalu hidup dalam kawanan besar', 'Lebih suka hidup menyendiri (kecuali induk yang membesarkan anak)', 'Hanya aktif pada siang hari', 'Suka berpindah-pindah melewati lautan'], 1),
      s(1, 'Berapa jumlah anak yang biasanya dilahirkan oleh induk harimau Malaya dalam sekali melahirkan?', ['1 ekor saja', '2 hingga 5 ekor anak', '6 hingga 10 ekor anak', 'Lebih dari 10 ekor anak'], 1),
      s(1, 'Sampai usia berapa anak harimau Malaya biasanya tinggal bersama induknya?', ['6 bulan', '1 tahun', '2 tahun', '5 tahun'], 2, true),
      s(1, 'Alat apa yang digunakan para penjaga hutan untuk mengamati kehidupan hewan di hutan secara diam-diam?', ['Drone suara keras', 'Kamera jebakan (camera trap)', 'Lampu sorot raksasa', 'Balon udara'], 1),
      s(1, 'Apa yang sedang diuji oleh Ranger Rocky di luar pada malam hari?', ['Sepatu roda baru', 'Sarung tangan cakar kucing barunya', 'Jaket antihujan', 'Topi berlampu'], 1, true),
      s(1, 'Siapa nama teman Ranger yang dihubungi melalui video call untuk meminta saran mencari harimau?', ['Ranger Joy', 'Ranger Max', 'Ranger Alex', 'Ranger Sam'], 0),
      s(1, 'Mengapa berjalan di area rerumputan tinggi sebaiknya dihindari saat mencari harimau Malaya?', ['Karena rumputnya sangat tajam', 'Karena belang harimau Malaya membantu mereka bersembunyi dan menyatu dengan rumput tinggi', 'Karena banyak serangga beracun', 'Karena tanahnya selalu berlumpur'], 1),
      s(1, 'Bagaimana status konservasi harimau Malaya menurut penjelasan Ranger Joy?', ['Populasinya sangat melimpah', 'Termasuk satwa terancam punah', 'Sudah punah seluruhnya di alam liar', 'Merupakan hewan peliharaan umum'], 1),
      s(1, 'Selain menggunakan suara, melalui apa lagi harimau Malaya berkomunikasi?', ['Melalui perubahan warna kulit', 'Melalui aroma', 'Melalui tarian di atas pohon', 'Melalui kedipan mata'], 1),
      s(1, 'Bagaimana cara Leo akhirnya mengetahui lokasi induk harimau Malaya di tengah kegelapan?', ['Memanggil dengan terompet besar', 'Mengakses rekaman dari semua kamera jebakan di daerah tersebut', 'Menyalakan kembang api', 'Menggunakan teropong panas'], 1),

      s(2, 'Hewan apa yang ditemukan tersangkut di dalam lumpur bersama Hero?', ['Anak kuda nil', 'Anak badak', 'Anak buaya', 'Anak kerbau'], 1),
      s(2, 'Apa nama spesies anak badak yang ditolong oleh Leo dan tim?', ['Badak Hitam Afrika', 'Badak Putih Selatan', 'Badak Bercula Satu Jawa', 'Badak Sumatera'], 1),
      s(2, 'Apa julukan lain dari badak putih berdasarkan bentuk bibir atasnya?', ['Badak berbibir bulat', 'Badak berbibir persegi', 'Badak berbibir segitiga', 'Badak berbibir lonjong'], 1),
      s(2, 'Mengapa badak suka berkubang di kolam berlumpur?', ['Untuk mencari ikan kecil', 'Untuk mendinginkan diri', 'Untuk menyembunyikan diri dari burung', 'Untuk mengasah kuku kaki'], 1),
      s(2, 'Selain mendinginkan diri, apa dua fungsi lain dari lumpur yang menempel di tubuh badak?', ['Sebagai tabir surya alami dan pelindung dari serangga', 'Sebagai pewarna kulit dan pengharum tubuh', 'Sebagai pemberat tubuh dan penyimpan makanan', 'Sebagai pelindung dari hujan es dan petir'], 0)
      /* Soal 41-50 belum ada: teks yang dikirim terpotong di soal 41. */
    ]
  };
})();
