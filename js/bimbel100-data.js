/* Materi + soal Bimbel 100. Satu entri di `pelajaran` = satu video + kuisnya.
 * s(bagian, soal, [A,B,C,D], kunci, cek)
 *   kunci : huruf 'A'-'D' (atau 0-3), atau null bila kunci belum dipastikan (soal itu TIDAK ditampilkan sampai kuncinya diisi).
 *   cek   : true bila kunci masih tebakan terpelajar. Soal ber-cek TIDAK ditampilkan ke anak sampai dicocokkan dengan video
 *           (lalu hapus ", true" di soal itu). Ubah TAMPILKAN_CEK ke true hanya untuk uji coba.
 * Menambah pelajaran: tambah satu objek di akhir `pelajaran` (id, judul, seri, video, durasi, gambar, bagian, soal).
 *
 * KLIP JAWABAN (opsional) per pelajaran:  klip: [{ no: 1, mulai: '01:23', selesai: '01:40', yakin: 'tinggi' }, ...]
 *   no     = nomor soal di pelajaran itu (urutan di dokumen soal, termasuk soal tersembunyi). Sama dengan format JSON dari Gemini.
 *   mulai/selesai = 'mm:ss' atau 'h:mm:ss'. Bila ada klip, anak yang salah diberi kesempatan kedua setelah menonton klip.
 *   yakin: 'rendah' = klip itu diabaikan (menit diragukan).
 * MULAI BAGIAN (opsional): mulaiBagian: ['00:00', '08:10', ...]  (urut sesuai `bagian`) -> tombol "Tonton bagian ini di video". */
(function () {
  function s(b, q, o, k, cek) { return { b: b, q: q, o: o, k: typeof k === 'string' ? 'ABCD'.indexOf(k) : k, cek: !!cek }; }
  window.BIMBEL100_DATA = {
    TAMPILKAN_CEK: false,
    pelajaran: [
      {
        id: 'p1',
        judul: 'Hari Konservasi Satwa Liar',
        seri: 'Leo si Penjaga Alam',
        video: 'M9M4aiWFQG0',
        durasi: '21 menit',
        gambar: '/img/bimbel100-leo.jpg',
        klip: [],
        mulaiBagian: [],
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
      },
      {
        id: 'p2',
        judul: 'Selamatkan Kura-Kura Raksasa',
        seri: 'Leo si Penjaga Alam',
        video: 'Q-lZ6xN_RR0',
        durasi: '40 menit',
        gambar: '/img/bimbel100-kura.jpg',
        klip: [],
        mulaiBagian: [],
        bagian: ['Kura-Kura Galapagos', 'Kepiting Laba-Laba Jepang', 'Kepiting Merah Pulau Natal', 'Kalajengking Kuning Brazil', 'Udang Belalang Sembah'],
        soal: [
        s(0, 'Siapa nama teman Leo yang ikut mencari kura-kura Galapagos di awal cerita?', ['Zari', 'Peo', 'Kyle', 'Kai'], 'B'),
        s(0, 'Berapa berat seekor kura-kura Galapagos yang disebutkan dalam video?', ['Sama dengan satu buah sepeda', 'Lebih dari satu lemari es', 'Sama dengan satu ekor kucing', 'Lebih ringan dari satu bantal'], 'B'),
        s(0, 'Bagaimana struktur bagian dalam cangkang kura-kura Galapagos sehingga terasa lebih ringan dan mudah dibawa?', ['Terbuat dari besi padat', 'Susunan sarang lebah yang menampung ruang udara kecil', 'Terbuat dari tulang padat tanpa celah', 'Berisi air laut'], 'B'),
        s(0, 'Selain membuat tubuh lebih ringan, apa fungsi lain dari cangkang kura-kura?', ['Untuk membantu berenang di lautan dalam', 'Untuk melindunginya dari pemangsa', 'Untuk menyimpan makanan', 'Untuk terbang'], 'B'),
        s(0, 'Sekitar berapa lama usia hidup kura-kura Galapagos?', ['10 tahun', '25 tahun', '50 tahun', '100 tahun'], 'D'),
        s(0, 'Buah apa yang diperebutkan oleh dua kura-kura Galapagos hingga mereka berkelahi?', ['Buah kelapa', 'Apel hijau dari pohon mancinil', 'Pisang hutan', 'Mangga matang'], 'B'),
        s(0, 'Mengapa Leo melarang Peo menyentuh buah pohon mancinil?', ['Karena baunya tidak enak', 'Karena pohon mancinil adalah pohon paling berbahaya di dunia dan semua bagiannya beracun', 'Karena buahnya sangat berduri', 'Karena buahnya terlalu berat'], 'B'),
        s(0, 'Apa yang terjadi jika kura-kura Galapagos memakan apel beracun dari pohon mancinil?', ['Mereka langsung sakit parah', 'Tidak berbahaya bagi mereka; mereka memang memakannya', 'Cangkangnya berubah warna', 'Mereka langsung tertidur'], 'B'),
        s(0, 'Masalah apa yang terjadi pada salah satu kura-kura saat Hero mencoba memancingnya?', ['Kura-kura itu masuk ke dalam lubang', 'Tubuhnya terbalik sehingga tidak bisa berdiri', 'Kakinya tersangkut di akar pohon', 'Ia berlari ke tengah laut'], 'B'),
        s(0, 'Apa dua bentuk cangkang utama kura-kura Galapagos menurut Ranger Rocky?', ['Bulat dan segitiga', 'Kubah dan punggung pelana', 'Kotak dan lonjong', 'Pipih dan berduri'], 'B'),
        s(0, 'Apa ciri-ciri kura-kura Galapagos berbentuk "kubah"?', ['Cangkangnya rata dan lehernya sangat panjang', 'Cangkangnya lebih bulat dan lehernya lebih pendek', 'Tidak memiliki cangkang sama sekali', 'Memiliki tanduk di atas kepala'], 'B'),
        s(0, 'Mengapa menggunakan kayu yang lebih panjang bisa membantu membalikkan kura-kura menurut Katy?', ['Karena lebih sedikit energi yang dibutuhkan (prinsip sains dasar/tuas)', 'Karena kayunya lebih harum', 'Karena kura-kura suka bermain kayu', 'Karena kayu panjang lebih ringan'], 'B'),

        s(1, 'Siapa Ranger yang menemukan kaki kepiting raksasa terdampar di pantai?', ['Kai', 'Kyle', 'Peo', 'Farah'], 'A'),
        s(1, 'Kaki raksasa yang ditemukan di pantai itu milik hewan apa?', ['Kepiting kelapa', 'Kepiting laba-laba Jepang', 'Udang galah', 'Lobster biru'], 'B'),
        s(1, 'Seukuran apakah tubuh utama kepiting laba-laba Jepang?', ['Sebesar kelereng', 'Seukuran bola basket', 'Seukuran koin', 'Seukuran mobil'], 'B'),
        s(1, 'Berapa panjang rentang kaki kepiting laba-laba Jepang dari cakar ke cakar?', ['Kurang dari 1 meter', 'Bisa mencapai lebih dari 3 meter', 'Sekitar 50 cm', 'Hanya 10 cm'], 'B'),
        s(1, 'Sampai usia berapa kepiting laba-laba Jepang bisa hidup?', ['5 tahun', '20 tahun', '100 tahun', '200 tahun'], 'C'),
        s(1, 'Di manakah habitat asli kepiting laba-laba Jepang?', ['Di puncak gunung bersalju', 'Di dasar perairan laut dalam', 'Di sungai air tawar', 'Di padang pasir'], 'B'),
        s(1, 'Apa yang dibuat Leo dan Katy untuk membantu kepiting laba-laba Jepang yang kehilangan satu kakinya?', ['Sepatu roda', 'Kaki mekanik buatan', 'Perahu karet', 'Pelampung renang'], 'B'),
        s(1, 'Apakah kepiting laba-laba Jepang bisa bertahan hidup meski kehilangan satu, dua, atau bahkan tiga kaki?', ['Tidak, mereka langsung mati', 'Ya, mereka tetap bisa bertahan hidup', 'Mereka harus hidup di darat', 'Mereka berubah menjadi ikan'], 'B'),
        s(1, 'Apa nama proses saat kepiting melepaskan cangkang lamanya agar cangkang baru yang lebih besar bisa tumbuh?', ['Hibernasi', 'Berganti kulit (molting)', 'Migrasi', 'Kamuflase'], 'B'),
        s(1, 'Kapan kepiting laba-laba Jepang terkadang bisa menumbuhkan kembali kaki barunya?', ['Saat berjemur di pantai', 'Saat mereka berganti kulit', 'Saat memakan rumput laut', 'Saat musim salju'], 'B'),

        s(2, 'Di mana Ranger Kyle sedang berkemah saat melihat jutaan kepiting muncul?', ['Pulau Komodo', 'Pulau Natal', 'Pulau Bali', 'Pulau Sumatera'], 'B'),
        s(2, 'Apa arti dari "bermigrasi" seperti yang dijelaskan Leo pada Katy?', ['Tidur panjang selama musim dingin', 'Berpindah dari satu tempat ke tempat lain (biasanya mencari makan atau menghindari cuaca dingin)', 'Berkelahi untuk mempertahankan wilayah', 'Berganti warna kulit'], 'B'),
        s(2, 'Di manakah kepiting merah Pulau Natal biasanya hidup sehari-hari?', ['Di dalam hutan', 'Di dalam gua es', 'Di dasar sungai', 'Di atas pohon tinggi'], 'A'),
        s(2, 'Kapan jutaan kepiting merah Pulau Natal bermigrasi ke pantai?', ['Setiap hari Senin', 'Setiap tahun ketika musim hujan dimulai', 'Hanya saat gerhana matahari', 'Setiap musim panas yang sangat kering'], 'B'),
        s(2, 'Apa tujuan utama kepiting merah Pulau Natal bermigrasi ke pantai?', ['Mencari mainan', 'Untuk kawin dan betinanya meletakkan telur di laut', 'Menghindari hujan di hutan', 'Berjemur di bawah matahari'], 'B'),
        s(2, 'Mengapa Leo dan teman-teman membasahi kepiting merah dengan air selama perjalanan di darat?', ['Agar mereka tidak kotor', 'Agar tubuh tetap lembab dan tidak kering terkena terik matahari', 'Agar mereka bisa berenang di aspal', 'Agar warnanya lebih cerah'], 'B'),
        s(2, 'Apa yang dibangun di Pulau Natal untuk memberikan jalan yang aman bagi kepiting menyeberang ke pantai?', ['Jembatan gantung kayu', 'Jalan khusus dan barikade pengarah', 'Terowongan bawah laut', 'Jalur kereta api'], 'B'),
        s(2, 'Bagaimana cara Katy menyelamatkan kepiting yang tersesat di jalanan ramai tanpa membahayakan diri sendiri?', ['Berlari mengejar mobil', 'Meletakkan jetpack di tanah dan mengendalikannya dari jarak jauh dengan tablet', 'Meminta bantuan burung', 'Menghentikan semua mobil dengan peluit'], 'B'),
        s(2, 'Berapa lama waktu yang dibutuhkan bayi-bayi kepiting merah untuk mencari jalan sendiri ke laut setelah menetas?', ['Dalam waktu sehari', 'Dalam waktu sebulan', 'Dalam waktu satu tahun', 'Dalam waktu lima tahun'], 'B'),

        s(3, 'Mengapa Leo dan teman-temannya sangat marah melihat sampah berserakan di hutan?', ['Karena sampah membuat hutan terlihat terlalu ramai', 'Karena sampah bisa melukai hewan dan membuat hewan kecil tersangkut di botol/kaleng kosong', 'Karena sampah mahal harganya', 'Karena sampah membuat pohon tumbuh terlalu cepat'], 'B'),
        s(3, 'Hewan berbahaya apa yang ditemukan di tumpukan sampah tersebut?', ['Ular kobra', 'Kalajengking kuning Brazil', 'Laba-laba hitam raksasa', 'Lebah hutan'], 'B'),
        s(3, 'Termasuk ke dalam kelompok hewan apakah kalajengking dan laba-laba?', ['Mamalia', 'Araknida', 'Amfibi', 'Reptil'], 'B'),
        s(3, 'Berapa jumlah kaki yang dimiliki oleh hewan kelompok araknida?', ['4 kaki', '6 kaki', '8 kaki', '10 kaki'], 'C'),
        s(3, 'Apa yang ada di ujung ekor kalajengking?', ['Bulu halus', 'Sengat berbisa', 'Sirip renang', 'Cangkang keras'], 'B'),
        s(3, 'Apa makanan utama kalajengking sehingga ia disebut hewan karnivora?', ['Buah-buahan manis', 'Daun-daunan hijau', 'Serangga seperti kecoa', 'Biji-bijian'], 'C'),
        s(3, 'Apa umpan yang digunakan Peo untuk memancing kalajengking kuning Brazil turun dari pohon?', ['Roti tawar', 'Mainan kecoa', 'Apel hijau', 'Ikan asin'], 'B'),
        s(3, 'Siapa yang tidak sengaja tersengat kakinya saat mengangkat keranjang perangkap kalajengking?', ['Leo', 'Katy', 'Peo', 'Ranger Rocky'], 'D'),
        s(3, 'Seberapa berbahayakah sengatan kalajengking kuning Brazil menurut Ranger Rocky?', ['Tidak sakit sama sekali', 'Sangat beracun dan dianggap paling berbahaya di Amerika Selatan, terutama bagi anak-anak', 'Hanya membuat gatal sebentar', 'Membuat orang langsung tertidur nyenyak'], 'B'),
        s(3, 'Bagaimana cara Ranger Rocky akhirnya dievakuasi ke rumah sakit?', ['Berjalan kaki', 'Dievakuasi menggunakan helikopter', 'Naik perahu dayung', 'Naik sepeda'], 'B'),

        s(4, 'Siapa teman Leo yang mengirim pesan mengenai perkelahian seru di bawah air?', ['Farah', 'Zari', 'Jane', 'Peo'], 'A'),
        s(4, 'Hewan apa yang ternyata sedang berkelahi hebat di dasar laut tersebut?', ['Hiu melawan cumi raksasa', 'Dua ekor udang belalang sembah', 'Paus melawan gurita', 'Kepiting melawan penyu'], 'B'),
        s(4, 'Apa dua jenis utama udang belalang sembah berdasarkan senjatanya?', ['Sprinter dan Jumper', 'Smasher dan Spearer', 'Swimmer dan Crawler', 'Fighter dan Runner'], 'B'),
        s(4, 'Seperti apa bentuk ujung cakar depan udang belalang sembah jenis "Smasher"?', ['Lancip seperti tombak', 'Terlihat seperti palu yang bisa meninju dan menghancurkan benda', 'Berbentuk seperti sendok', 'Berbentuk seperti jaring'], 'B'),
        s(4, 'Bagaimana cara udang belalang sembah jenis "Spearer" menyerang?', ['Menggunakan cakar yang lancip seperti tombak untuk menusuk', 'Menyemprotkan tinta hitam', 'Memukul dengan ekornya', 'Menggigit dengan gigi taring besar'], 'A'),
        s(4, 'Bagaimana bukti kekuatan tinju udang belalang sembah kecil saat kamera Hero mendekat?', ['Kameranya hanyut terbawa arus', 'Mereka cukup kuat untuk memecahkan kaca kamera', 'Kameranya berubah warna', 'Mereka memakan kabel kamera'], 'B'),
        s(4, 'Menurut Ranger Rocky, bagaimana sifat udang belalang sembah dalam memilih lawan berkelahi?', ['Berkelahi sembarangan dengan siapa saja', 'Memilih lawan dan hanya melawan jika mereka pikir punya kesempatan untuk menang', 'Hanya berkelahi saat tidur', 'Tidak pernah berani berkelahi'], 'B'),
        s(4, 'Apa rencana Leo untuk menghentikan perkelahian dua udang belalang sembah tersebut?', ['Mengubah Platypus 1 menjadi udang belalang sembah raksasa ("Shrimzilla")', 'Menyalakan lampu sorot yang sangat terang', 'Menguras air laut', 'Meminta bantuan hiu'], 'A'),
        s(4, 'Apa yang justru terjadi setelah "Shrimzilla" mendekati kedua udang belalang sembah?', ['Kedua udang langsung tidur', 'Kedua udang berhenti berkelahi, bekerja sama sebagai tim, lalu mengejar Leo dan Farah', 'Kedua udang berterima kasih', 'Kedua udang melompat ke atas permukaan air'], 'B')
        ]
      },
      {
        id: 'p3',
        judul: 'Kepiting Laba-Laba Jepang Raksasa?!',
        seri: 'Leo si Penjaga Alam',
        video: 'vc82m_ioY0k',
        durasi: '40 menit',
        gambar: '/img/bimbel100-kepiting.jpg',
        klip: [],
        mulaiBagian: [],
        bagian: ['Kepiting Laba-Laba Jepang', 'Udang Belalang Sembah', 'Kuda Laut Perut Besar', 'Ikan Buntal Berbintik Putih', 'Ikan Paus Bungkuk'],
        soal: [
        s(0, 'Siapa Ranger yang menemukan kaki kepiting raksasa terdampar di pantai?', ['Kai', 'Kyle', 'Peo', 'Farah'], 'A'),
        s(0, 'Kaki raksasa yang ditemukan di pantai itu milik hewan apa?', ['Kepiting kelapa', 'Kepiting laba-laba Jepang', 'Udang galah', 'Lobster biru'], 'B'),
        s(0, 'Seukuran apakah tubuh utama kepiting laba-laba Jepang?', ['Sebesar kelereng', 'Seukuran bola basket', 'Seukuran koin', 'Seukuran mobil'], 'B'),
        s(0, 'Berapa panjang rentang kaki kepiting laba-laba Jepang dari cakar ke cakar?', ['Kurang dari 1 meter', 'Lebih dari 3 meter', 'Sekitar 50 cm', 'Hanya 10 cm'], 'B'),
        s(0, 'Sampai usia berapa kepiting laba-laba Jepang bisa hidup?', ['5 tahun', '20 tahun', '100 tahun', '200 tahun'], 'C'),
        s(0, 'Di manakah habitat asli kepiting laba-laba Jepang?', ['Di puncak gunung bersalju', 'Di dasar perairan laut dalam', 'Di sungai air tawar', 'Di padang pasir'], 'B'),
        s(0, 'Apa yang dibuat Leo dan Katy untuk membantu kepiting laba-laba Jepang yang kehilangan satu kakinya?', ['Sepatu roda', 'Kaki mekanik buatan', 'Perahu karet', 'Pelampung renang'], 'B'),
        s(0, 'Apakah kepiting laba-laba Jepang bisa bertahan hidup meski kehilangan satu, dua, atau tiga kaki?', ['Tidak, mereka langsung mati', 'Ya, mereka tetap bisa bertahan hidup', 'Mereka harus hidup di darat', 'Mereka berubah menjadi ikan'], 'B'),
        s(0, 'Apa nama proses saat kepiting melepaskan cangkang lamanya agar cangkang baru bisa tumbuh?', ['Hibernasi', 'Berganti kulit (molting)', 'Migrasi', 'Kamuflase'], 'B'),
        s(0, 'Kapan kepiting laba-laba Jepang terkadang bisa menumbuhkan kembali kaki barunya?', ['Saat berjemur di pantai', 'Saat mereka berganti kulit', 'Saat memakan rumput laut', 'Saat musim salju'], 'B'),

        s(1, 'Siapa teman Leo yang mengirim pesan mengenai perkelahian seru di bawah air?', ['Farah', 'Zari', 'Jane', 'Peo'], 'A'),
        s(1, 'Hewan apa yang ternyata sedang berkelahi hebat di dasar laut tersebut?', ['Hiu melawan cumi raksasa', 'Dua ekor udang belalang sembah', 'Paus melawan gurita', 'Kepiting melawan penyu'], 'B'),
        s(1, 'Apa dua jenis utama udang belalang sembah berdasarkan senjatanya?', ['Sprinter dan Jumper', 'Smasher dan Spearer', 'Swimmer dan Crawler', 'Fighter dan Runner'], 'B'),
        s(1, 'Seperti apa bentuk ujung cakar depan udang belalang sembah jenis "Smasher"?', ['Lancip seperti tombak', 'Terlihat seperti palu untuk menghancurkan', 'Berbentuk seperti sendok', 'Berbentuk seperti jaring'], 'B'),
        s(1, 'Bagaimana cara udang belalang sembah jenis "Spearer" menyerang?', ['Menggunakan cakar lancip seperti tombak untuk menusuk', 'Menyemprotkan tinta hitam', 'Memukul dengan ekornya', 'Menggigit dengan taring besar'], 'A'),
        s(1, 'Bagaimana bukti kekuatan tinju udang belalang sembah saat kamera Hero mendekat?', ['Kameranya hanyut terbawa arus', 'Mereka cukup kuat untuk memecahkan kaca kamera', 'Kameranya berubah warna', 'Mereka memakan kabel kamera'], 'B'),
        s(1, 'Menurut Ranger Rocky, bagaimana sifat udang belalang sembah dalam memilih lawan berkelahi?', ['Berkelahi sembarangan dengan siapa saja', 'Memilih lawan dan melawan jika pikir punya kesempatan untuk menang', 'Hanya berkelahi saat tidur', 'Tidak pernah berani berkelahi'], 'B'),
        s(1, 'Apa rencana Leo untuk menghentikan perkelahian dua udang belalang sembah tersebut?', ['Mengubah Platypus 1 menjadi udang belalang sembah raksasa ("Shrimzilla")', 'Menyalakan lampu sorot yang sangat terang', 'Menguras air laut', 'Meminta bantuan hiu'], 'A'),
        s(1, 'Bahan alami apa yang digunakan Leo untuk membuat warna Platypus 1 seperti udang belalang sembah?', ['Pasir putih', 'Rumput laut', 'Batu karang', 'Lumpur laut'], 'B'),
        s(1, 'Apa yang justru terjadi setelah "Shrimzilla" mendekati kedua udang belalang sembah?', ['Kedua udang langsung tidur', 'Kedua udang berhenti berkelahi, bekerja sama sebagai tim, lalu mengejar Leo dan Farah', 'Kedua udang berterima kasih', 'Kedua udang melompat ke atas permukaan air'], 'B'),

        s(2, 'Berapa suhu air laut yang sempurna untuk menyelam scuba menurut alat Katy?', ['10,5 derajat Celsius', '24,3 derajat Celsius', '38,0 derajat Celsius', '5,2 derajat Celsius'], 'B'),
        s(2, 'Spesies kuda laut apa yang ditemukan Leo dan Katy di bawah air?', ['Kuda laut kerdil', 'Kuda laut perut besar', 'Kuda laut daun', 'Kuda laut naga'], 'B'),
        s(2, 'Apa perbedaan fisik antara kuda laut perut besar jantan dan betina?', ['Jantan memiliki perut yang halus, sementara betina lebih runcing', 'Jantan memiliki sayap, betina tidak', 'Betina tidak memiliki ekor', 'Jantan berwarna hitam pekat'], 'A'),
        s(2, 'Apa keunikan mata kuda laut perut besar?', ['Hanya bisa melihat ke belakang', 'Matanya dapat bergerak secara mandiri sehingga bisa melihat ke arah mana pun', 'Matanya menyala seperti senter di malam hari', 'Matanya tidak bisa berkedip sama sekali'], 'B'),
        s(2, 'Apa yang pertama kali dicoba Leo agar kuda laut jantan terlihat lebih cepat?', ['Memasangkannya sirip kayu', 'Menggunakan bantuan jetpack Hero', 'Menyuruhnya menaiki punggung lumba-lumba', 'Memberinya sepatu selam'], 'B'),
        s(2, 'Mengapa rencana menghias kuda laut jantan dengan warna-warna dan rumput laut gagal?', ['Rumput lautnya terlalu banyak sehingga betina tidak mengenalinya lagi', 'Air laut menjadi terlalu dingin', 'Warnanya langsung luntur', 'Kuda laut betina sedang tidur'], 'A'),
        s(2, 'Hewan apa yang justru tertarik dengan hiasan kuda laut jantan tersebut?', ['Seekor ikan hiu', 'Seekor kepiting', 'Seekor gurita', 'Seekor ubur-ubur'], 'B'),
        s(2, 'Bagaimana cara kuda laut perut besar jantan yang sebenarnya untuk menarik perhatian betina?', ['Menunjukkan gigi tajamnya', 'Melakukan tarian kawin dengan berenang bersama, mengibaskan sirip, dan menjalin ekor', 'Menggali lubang besar di pasir', 'Melompat tinggi ke atas permukaan air'], 'B'),
        s(2, 'Apa yang dilakukan Leo untuk mendukung tarian kawin kuda laut jantan?', ['Mengadakan pesta tarian bawah air dengan musik', 'Menyalakan lampu sorot merah', 'Memberinya makanan udang', 'Meniup peluit laut'], 'A'),
        s(2, 'Di mana kuda laut betina meletakkan telurnya?', ['Di bawah batu karang', 'Di dalam kantung perut kuda laut jantan (jantan yang melahirkan)', 'Di dalam cangkang kerang', 'Di antara daun rumput laut'], 'B'),

        s(3, 'Siapa Ranger yang menemukan cincin pasir misterius di dasar laut?', ['Ranger Kai', 'Ranger Jane', 'Ranger Zumi', 'Ranger Joy'], 'A'),
        s(3, 'Di perairan pulau manakah cincin pasir tersebut ditemukan?', ['Pulau Natal', 'Pulau Oshima Amami', 'Pulau Komodo', 'Pulau Galapagos'], 'B'),
        s(3, 'Apa yang awalnya diduga Leo mengenai asal-usul cincin pasir tersebut?', ['Dibuat oleh penyelam profesional', 'Merupakan sinyal atau pesan untuk serangan alien', 'Bekas jatuhnya meteor', 'Dibuat oleh kapal selam'], 'B'),
        s(3, 'Hewan laut apa yang sebenarnya membuat cincin pasir tersebut?', ['Gurita cincin biru', 'Ikan buntal berbintik putih', 'Ikan pari manta', 'Bintang laut'], 'B'),
        s(3, 'Berapa lama waktu yang dibutuhkan ikan buntal berbintik putih untuk menyelesaikan cincin pasirnya?', ['1 jam', '1 hari', '10 hari', '1 tahun'], 'C'),
        s(3, 'Dengan apa ikan buntal menghias cincin pasir yang dibuatnya?', ['Dengan potongan plastik', 'Dengan kulit kerang', 'Dengan rumput laut', 'Dengan mutiara'], 'B'),
        s(3, 'Apa yang terjadi saat ikan buntal berbintik putih merasa takut atau terkejut?', ['Ia menyemprotkan tinta hitam', 'Ia memasukkan air ke dalam perutnya agar terlihat lebih besar', 'Ia mengubur seluruh tubuhnya di pasir', 'Ia berubah menjadi transparan'], 'B'),
        s(3, 'Hewan besar apa yang tidak sengaja merusak mahakarya cincin pasir ikan buntal?', ['Ikan hiu putih', 'Ikan paus bungkuk', 'Ikan pari raksasa', 'Penyu belimbing'], 'B'),
        s(3, 'Apa tujuan ikan buntal berbintik putih jantan membuat pola cincin pasir yang indah?', ['Untuk tempat bersembunyi dari hiu', 'Untuk menarik perhatian betina agar mau meletakkan telurnya di tengah cincin', 'Untuk menandai batas wilayah berburu', 'Untuk tempat tidur di malam hari'], 'B'),
        s(3, 'Bagaimana cara Ranger Rocky menjauhkan ikan paus bungkuk dari lokasi cincin pasir?', ['Mendorongnya dengan kapal', 'Mengajak paus itu pergi dengan nyanyiannya', 'Menyalakan suara sirine keras', 'Melempar jaring besar'], 'B'),

        s(4, 'Alat penemuan hebat apa yang diciptakan oleh Kai?', ['Alat penerjemah bahasa hewan ke bahasa manusia', 'Kacamata tembus pandang air', 'Sepatu terbang bawah laut', 'Robot pencari harta karun'], 'A'),
        s(4, 'Berapa panjang rata-rata ikan paus bungkuk dewasa?', ['2 hingga 4 meter', '6 hingga 8 meter', '12 hingga 16 meter (sepanjang bus sekolah)', '30 hingga 40 meter'], 'C'),
        s(4, 'Berapa berat ikan paus bungkuk dewasa?', ['Sekitar 1.000 kg', 'Sekitar 10.000 kg', 'Sekitar 40.000 kg (hampir sama dengan 6 ekor gajah Afrika)', 'Sekitar 100.000 kg'], 'C'),
        s(4, 'Siapa di antara paus bungkuk yang dikenal suka menyanyikan melodi keras, panjang, dan kompleks?', ['Paus bungkuk jantan', 'Bayi paus bungkuk', 'Hanya paus bungkuk betina', 'Paus bungkuk yang sedang tidur'], 'A'),
        s(4, 'Apa sebutan untuk perilaku saat ikan paus melompat keluar dari laut lalu menghempaskan tubuhnya?', ['Diving', 'Breaching', 'Floating', 'Gliding'], 'B'),
        s(4, 'Apa yang terjadi pada Hero saat terjadi kekacauan di sekitar kumpulan paus bungkuk?', ['Ia tertidur di atas perahu', 'Ia tidak sengaja masuk ke dalam perut ikan paus bungkuk', 'Ia kehilangan jaket pelampungnya', 'Ia terbawa arus ke pantai'], 'B'),
        s(4, 'Mengapa Hero tetap aman dan tidak terluka meski berada di dalam mulut paus bungkuk?', ['Karena Hero memakai baju besi', 'Karena paus bungkuk tidak punya gigi dan tenggorokannya kecil (seukuran jeruk Bali)', 'Karena paus bungkuk tidak pernah menutup mulutnya', 'Karena Hero bisa berenang sangat cepat keluar'], 'B'),
        s(4, 'Makanan berukuran kecil apa yang biasanya dimakan oleh ikan paus bungkuk?', ['Ikan hiu dan singa laut', 'Ikan kril dan ikan teri', 'Penyu dan lumba-lumba', 'Kepiting raksasa'], 'B'),
        s(4, 'Bagaimana cara Leo menemukan paus bungkuk mana yang menelan Hero?', ['Meminta paus bernyanyi bergantian agar Hero bisa merasakan suara gemuruhnya', 'Menyinari mulut semua paus dengan senter', 'Mengetuk punggung semua paus satu per satu', 'Menggunakan radar logam'], 'A'),
        s(4, 'Bagaimana cara Ranger Rocky membuat ikan paus bungkuk mau bernyanyi?', ['Memutar lagu rock keras', 'Ranger Rocky bisa berbicara bahasa paus', 'Menggelitik sirip paus', 'Memberi mereka makanan ikan'], 'B')
        ]
      }
    ]
  };
})();
