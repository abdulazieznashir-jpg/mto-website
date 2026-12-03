# Brief Desain: Ornamen Mushaf untuk Website Mahkota Tahfizh Online

Berkas pendukung di folder yang sama:
- `referensi-mushaf.jpg`: foto halaman mushaf cetakan Madinah (Juz 30: Al-Kafirun dan An-Nasr) yang menjadi acuan.
- `preview.html`: contoh komponen yang sudah diterjemahkan ke HTML/CSS/SVG. Buka di browser untuk melihat hasil yang diharapkan.

---

## 1. Tujuan dan suasana

Website harus terasa seperti **membuka mushaf**: tenang, bersih, khidmat, dan tertata. Ornamen biru muda di atas kertas krem memberi kesan suci tanpa ramai. Ornamen adalah bingkai, bukan isi. Teks tetap mudah dibaca dan tombol tetap jelas.

Kata kunci: khidmat, rapi, simetris, ringan, klasik-modern, "mushaf Madinah".

---

## 2. Analisis ornamen di foto (elemen per elemen)

| Elemen di mushaf | Ciri visual | Dipakai di website untuk |
|---|---|---|
| **Bingkai halaman** | Dua garis tipis biru sejajar. Di antaranya ada **pita sulur**: garis gelombang dengan daun kecil berisi biru muda dan titik biru tua di setiap lengkung. Sudut bingkai punya simpul kecil. | Bingkai konten utama di desktop (hero, halaman formulir). Di HP disederhanakan. |
| **Tab kepala halaman** | Dua "tab" di atas bingkai: kanan bertulis juz, kiri bertulis nama surah. Bentuknya persegi dengan **bahu melengkung** di kedua ujung atas, bergaris ganda. | Bar navigasi atas, label kategori, judul kecil halaman (mis. "Pendaftaran" / "Program"). |
| **Panel nama surah** | Pita persegi panjang bergaris ganda. Di tengah ada **kartus** (bingkai judul) dengan ujung runcing kiri-kanan dan garis ganda. Kiri-kanan kartus diisi **anyaman geometris**: lengkung bersilangan membentuk belah ketupat, dengan titik biru di setiap persilangan. | Judul setiap bagian (section heading). |
| **Basmalah** | Kaligrafi di tengah, tanpa bingkai, di bawah panel judul. | **Tidak dipakai sebagai hiasan** (lihat bagian 8). Bisa diganti subjudul kecil berbahasa Arab non-ayat. |
| **Tanda akhir ayat** | Medali bundar kecil: lingkaran luar bergerigi (sekitar 12 lekuk), lingkaran dalam, angka Arab di tengah, garis biru muda. | Nomor langkah, nomor urut daftar, angka statistik, penanda tahap pendaftaran. |
| **Kertas dan tinta** | Kertas krem gading. Bagian dalam bingkai sedikit lebih terang. Tinta hitam pekat. | Latar halaman, latar kartu, warna teks. |

Prinsip bentuk yang harus dijaga:
- **Garis selalu tipis dan ganda** (dua garis sejajar berjarak 3–5 px).
- **Simetris kiri-kanan**.
- **Titik biru tua** sebagai aksen di persilangan, ujung, dan sudut.
- **Sudut lancip atau melengkung lembut**, tidak membulat tebal ala aplikasi modern.

---

## 3. Palet warna (token CSS)

```css
:root {
  --paper:     #F4EEDB; /* kertas di luar bingkai / latar halaman */
  --panel:     #FBF8EC; /* kertas di dalam bingkai / kartu */
  --orn-light: #A9D3EF; /* isian daun, isian medali */
  --orn:       #4E9FD6; /* garis utama ornamen */
  --orn-deep:  #1F72B4; /* titik dan aksen */
  --ink-blue:  #1A4E7A; /* teks biru, tombol utama */
  --ink:       #1C1A16; /* teks utama */
  --ink-soft:  #5E5A50; /* teks sekunder */
}
```

Aturan:
- **Biru muda (`--orn-light`, `--orn`) hanya untuk ornamen**, tidak untuk teks. Kontrasnya terlalu rendah di atas krem.
- Teks memakai `--ink` atau `--ink-blue`. Tombol utama memakai latar `--ink-blue` dengan teks putih.
- Warna diambil dari foto lalu dikalibrasi. Foto agak redup, jadi **cocokkan dengan mushaf cetak aslinya** sebelum final.
- **Mode gelap (opsional):** latar biru malam `#0E2236`, panel `#132B44`, ornamen `#7FB8E3`, teks `#F2EAD3`.

---

## 4. Tipografi

- **Teks Latin (isi dan judul):** Inter (sudah dipakai website). Judul tebal 700 dengan jarak huruf sedikit dirapatkan (−0.02em).
- **Label Arab hiasan (bukan ayat):** Amiri atau Scheherazade New, 16–20 px, warna `--ink-blue`.
- **Angka di medali:** boleh angka Arab (١ ٢ ٣) untuk nuansa mushaf. Di tempat yang butuh kejelasan (harga, statistik) pakai angka Latin.

---

## 5. Komponen (spesifikasi detail)

Semua ornamen dibuat dengan **SVG inline atau SVG data-URI di CSS**, tidak memakai gambar raster. Alasannya: tajam di semua layar, ringan, dan warnanya bisa diatur lewat token.

### 5.1 Bingkai mushaf (`.mushaf-frame`)
- Garis luar dan dalam: 1.4 px `--orn`, jarak antargaris 4–5 px.
- Pita sulur di antara garis: tebal 26 px (desktop) atau 12 px (HP). Isinya tile SVG 44×26 px berulang: gelombang, 2 daun berisi `--orn-light`, satu titik `--orn-deep`.
- 4 simpul sudut: SVG 40×40 px (lengkung ganda dan lingkaran bertitik), dicerminkan untuk tiap sudut.
- Isi bingkai: latar `--panel`, padding 32 px (desktop) atau 22 px (HP).
- **Jangan** membingkai setiap bagian kecil. Satu bingkai besar per halaman atau per blok utama.

### 5.2 Tab kepala (`.tab`)
- Bentuk: persegi dengan bahu melengkung di dua ujung atas (lihat path SVG di `preview.html`), garis ganda 1.4 px dan 1.2 px.
- Tinggi minimal 52 px, teks 600, rata tengah.
- Di desktop dua tab sejajar (merek di kiri, slogan atau CTA di kanan). Di HP ditumpuk.

### 5.3 Panel judul bagian (`.panel-judul`)
- Grid tiga kolom: `anyaman | kartus | anyaman`. Tinggi minimal 104 px.
- Bingkai panel: garis ganda.
- Anyaman: tile SVG 38×38 px, 4 lengkung bersilangan, titik `--orn-deep` di tengah dan sudut tile.
- Kartus: segi enam memanjang dengan ujung runcing kiri-kanan, garis ganda, titik di kedua ujung. Isinya label Arab kecil dan judul Latin 20–28 px.
- Di HP, kolom anyaman menyempit menjadi 22 px.

### 5.4 Medali nomor (`.medali`)
- 54×54 px. Lingkaran luar bergerigi 12 lekuk (isian `#EAF4FB`, garis `--orn`), lingkaran dalam r=16.5 (isian `--panel`), angka 18 px `--ink-blue`.
- Untuk nomor langkah, nomor daftar, dan penanda tahap di alur pendaftaran (Program, Hari, Paket, Durasi, Daftar).

### 5.5 Pemisah bagian (`.pemisah`)
- Dua garis horizontal dengan pita sulur di tengah, tinggi 24 px. Dipakai di antara bagian besar.

### 5.6 Kartu (`.kartu`)
- Latar `--panel`, garis ganda tipis, **titik biru tua di 4 sudut** (7 px).
- Tidak ada bayangan tebal. Kalau perlu, bayangan sangat halus.

### 5.7 Tombol
- **Utama:** latar `--ink-blue`, teks putih, ujung runcing kiri-kanan (clip-path segi enam memanjang, meniru kartus), tinggi 48 px.
- **Sekunder:** garis 1.5 px `--ink-blue`, latar transparan, bentuk kapsul.
- Fokus keyboard harus terlihat jelas (outline 2 px `--orn-deep`).

### 5.8 Roset hero (opsional)
- Roset bulat dari 16 kelopak elips bertumpuk, cincin ganda, dan titik-titik di cincin. Pakai sebagai ilustrasi hero kalau tidak ada foto.

---

## 6. Tata letak per halaman

**Beranda / landing iklan (`bimbingan-hafalan-30-juz`):**
1. Tab kepala: merek dan "Private 1-on-1 · Tahsin & Tahfidz".
2. Hero di dalam bingkai mushaf: judul, harga mulai Rp199.000/bulan, dua tombol. Roset atau foto di kanan (di HP pindah ke atas).
3. Pemisah.
4. Panel judul "Program Belajar", lalu tiga kartu bermedali.
5. Panel judul "Paket", lalu kartu Silver, Gold, Platinum dengan harga per bulan terlihat.
6. Panel judul "Cara Mendaftar", lalu langkah bermedali.
7. Testimoni dalam kartu bergaris ganda.

**Alur pendaftaran (popup / halaman penuh):**
- Penanda tahap (Program, Hari, Paket, Durasi, Daftar) memakai medali kecil.
- Kartu pilihan paket memakai gaya `.kartu`. Kartu terpilih: garis `--orn-deep` dan latar `#EAF4FB`.
- **Jangan menambah langkah atau mengubah logika alur.** Ubah tampilannya saja.

**Halaman lowongan:** panel judul untuk tiap posisi, kartu bermedali untuk tiap posisi, formulir di dalam bingkai mushaf.

---

## 7. Responsif dan performa

- Lebar ≤ 720 px: pita bingkai 12 px, simpul sudut 26 px, tab ditumpuk, grid satu kolom, kolom anyaman 22 px.
- Tidak boleh ada scroll horizontal di lebar 390 px.
- Semua ornamen SVG. Total tambahan aset di bawah 15 KB. Tidak ada gambar latar besar.
- Kecepatan halaman di HP harus tetap terjaga, karena trafik iklan hampir semuanya dari HP.

---

## 8. Adab dan etika (wajib)

- **Jangan memakai ayat Al-Qur'an, basmalah, atau lafaz Allah sebagai hiasan**: latar, motif berulang, ikon, atau elemen yang bisa terpotong, terinjak (footer), atau tercetak di tempat tidak layak.
- Label Arab hiasan cukup kata umum non-ayat, misalnya "بَرْنَامَج" (program) atau "خُطُوَات" (langkah).
- Ornamen boleh terinspirasi mushaf, tapi tidak boleh meniru halaman mushaf utuh beserta teks ayatnya.

---

## 9. Yang tidak boleh

- Gradasi mencolok, bayangan tebal, sudut membulat besar, ikon kartun.
- Biru muda untuk teks.
- Ornamen di setiap elemen. Batasi bingkai penuh per halaman, panel judul per bagian, dan medali untuk nomor.
- Mengubah alur pendaftaran, logika harga, atau kode pelacakan pixel saat mengganti tampilan.

---

## 10. Prompt siap kirim ke AI

Salin teks di bawah, lalu lampirkan `referensi-mushaf.jpg`, `preview.html`, dan berkas ini.

> Saya ingin mendesain ulang tampilan website Mahkota Tahfizh Online (lembaga belajar Al-Qur'an privat online) dengan gaya ornamen mushaf cetakan Madinah: ornamen biru muda bergaris ganda di atas kertas krem, seperti foto terlampir.
>
> Ikuti brief terlampir dengan ketat: token warna di bagian 3, komponen di bagian 5 (bingkai mushaf, tab kepala, panel judul dengan kartus dan anyaman, medali nomor, pemisah, kartu, tombol), tata letak di bagian 6, dan aturan adab di bagian 8. Pakai `preview.html` sebagai acuan visual dan kode awal.
>
> Batasan teknis: situs statis HTML/CSS/JS tanpa framework, ornamen dibuat dengan SVG (inline atau data-URI), harus responsif di lebar 390 px tanpa scroll horizontal, dan ringan dimuat di HP. Jangan mengubah alur pendaftaran, logika harga, atau kode Meta Pixel. Ubah tampilan saja.
>
> Kerjakan per halaman, mulai dari landing page iklan. Untuk setiap perubahan, tunjukkan potongan kode dan jelaskan komponen mana yang dipakai.

---

## 11. Keputusan yang perlu diambil pemilik

1. **Warna merek:** website sekarang memakai emas-coklat (`#8C6526`). Ada dua pilihan:
   - (a) Ganti total ke biru mushaf.
   - (b) Ornamen biru, tombol utama tetap emas-coklat sebagai identitas merek.
2. **Kepadatan ornamen:** bingkai penuh di setiap halaman, atau hanya di landing page dan formulir.
3. **Angka di medali:** angka Arab (١ ٢ ٣) atau angka Latin (1 2 3).
