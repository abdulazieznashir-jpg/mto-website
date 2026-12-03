#!/usr/bin/env python3
"""Mengubah CSV testimoni peserta menjadi berkas JSON untuk website.

Pemakaian:  python3 -I design/testimoni/buat-testimoni.py  <berkas.csv>
Keluaran :  data/testimoni.json          (semua testimoni yang lolos saring, untuk halaman /testimoni)


Aturan penyaringan (privasi dan mutu):
- Domisili HANYA dipakai bila berupa kota/kabupaten/provinsi. Bila memuat nama jalan, RT/RW, nomor, blok,
  perumahan, dan sejenisnya, domisili dibuang (tidak pernah ditampilkan).
- Testimoni yang memuat nomor telepon, tautan, atau @akun dibuang.
- Kalimat keluhan/saran/"belum ada kritik" dibuang (lihat KELUHAN), termasuk dari kolom doa.
- Isi testimoni TIDAK diubah, hanya dirapikan spasinya. Nama ditulis ulang dengan huruf kapital awal kata
  bila aslinya semua huruf besar/kecil.
"""
import csv, json, re, sys, os, random, collections

csv.field_size_limit(10 ** 7)
# kalimat keluhan, saran, atau "belum ada kritik" (kolom doa di sebagian formulir dipakai peserta untuk kritik/saran)
KELUHAN = re.compile(r"\b(kritik\w*|saran|tolong|mohon|kendalanya|kecewa|telat|terlambat|lambat|sebaiknya|sanksi)\b|kendala saya|jangan set|"
                     r"kurang (tepat|cocok|maksimal|konsentrasi|sabar|bisa memposisikan|pas)|hanya (saja|sj)\b|cuma (terkadang|masih)|"
                     r"masih (kurang|sering)|tidak membacakan|tdk membacakan|ganti jam|kacau|perhatikan lagi|mungkin ada baiknya|"
                     r"agar ditentukan|kalau boleh|sudah baik|sudah bagus|udah baik|dah puas|untuk waktu kbm", re.I)
KONTAK = re.compile(r"(\+?62|\b08)\d{7,}|https?://|www\.|@\w+", re.I)
ALAMAT = re.compile(r"\b(cluster|klaster|residence|regency|griya|graha|villa|vila|sektor|kavling|toko|smp|sma|sd|smk|mi|mts|ma|sekolah|kampus|universitas|jl|jalan|jln|gg|gang|rt|rw|no|nomor|blok|perum|perumahan|komplek|kompleks|komp|desa|dusun|dsn|ds|kel|kelurahan|kec|kecamatan|rumah|apartemen|apt|asrama|pondok|ponpes|pesantren|kost|kos|lantai|lt)\b\.?", re.I)
KATA_BAIK = ("alhamdulillah", "bermanfaat", "membantu", "semangat", "tajwid", "ustadzah", "ustadz", "ustazah", "sabar", "mudah",
             "fleksibel", "hafalan", "bacaan", "makhraj", "muroja", "ziyadah", "tahsin", "terima kasih", "jazakumullah", "barakallah", "senang", "nyaman", "ramah")


def rapi_spasi(s):
    return re.sub(r"\s+", " ", s.replace(" ", " ")).strip()


def kapital(s):
    s = rapi_spasi(s)
    if s.isupper() or s.islower():
        s = " ".join(w[:1].upper() + w[1:].lower() for w in s.split(" "))
    else:   # campuran (mis. "Arika Al fadiyah"): cukup huruf pertama tiap kata dibesarkan
        s = " ".join(w[:1].upper() + w[1:] for w in s.split(" "))
    return s


def bersihkan_domisili(d):
    d = rapi_spasi(d)
    if not d or re.search(r"\d", d) or ALAMAT.search(d):
        return ""
    bagian = [kapital(b) for b in d.split(",") if b.strip()][:2]
    hasil = ", ".join(bagian)
    return hasil if 2 <= len(hasil) <= 40 else ""


def program(kolom, file):
    k = (kolom + " " + file).lower()
    if "doa" in kolom.lower():
        return "doa"
    if "muroja" in k:
        return "muroja'ah"
    if "ziyadah" in k:
        return "ziyadah"
    if "tahsin" in k:
        return "tahsin"
    return "umum"

# Urutan tampil: testimoni yang dibaca dan dipilih manual (hasil nyata, cerita sebelum-sesudah, beragam latar peserta) tampil
# paling atas; sisanya diurutkan dengan skor mutu di bawah; kartu yang hanya berisi doa di paling akhir.
KURASI = [("Nur Millenia", "Awalnya saya ragu"), ("Arika", "1 juz dalam 1 bulan"), ("Reykha", "punya bayi"),
          ("Kharisma", "pede saat mengajar"), ("Evy Mukriani", "bekerja full time"), ("Annur Rahmah", "dua kali"),
          ("Selfiah", "anggap sudah benar"), ("Nayla Soraya", "8 surat"), ("Ernawati", "menginspirasi"),
          ("Hijrah Amir", "canggung"), ("Ega Anggra", "sering tertunda"), ("Fanny Fatiya", "tidak ada yg tidak mungkin"),
          ("Wardatul", "pesantren"), ("Syifani", "sambung ayat"), ("Zulfa Rizki", "sesibuk apapun"), ("Ulfa Rosyidah", "flexible"),
          ("Zalfa Khansa", "kuliah"), ("Nafeeza", "anak saya"), ("Rahmiy", "terorganisir"), ("Andita", "daripada sebelumnya"),
          ("Ersha", "mengimplementasikan"), ("Fakhri", "se konsisten"), ("Salsabila Anindya", "Beruntung banget"),
          ("Afifah", "anugerah"), ("Nur Melisa", "bekerja"), ("Aanisah", "mutqin dalam membimbing"),
          ("Ismi Sulistiyawati", "dulu sy tdk mengerti"), ("Shofarida", "periode 8"), ("Aman Pratama", "30 juz")]

HASIL=r"\d+ ?(juz|surat|surah|bulan|halaman)|hafal \d|khatam|lancar|mutqin|terorganisir|tajwid|makhraj|makharij|makhroj|tartil|pede|percaya diri|lebih baik|membaik|bertambah|nambah|target"
CERITA=r"awalnya|sebelumnya|sebelum ikut|dulu|tadinya|ternyata|akhirnya|selama ini|setelah \w+ (bulan|bln)|setelah mengikuti|sejak"
PERSONA=r"ibu rumah tangga|\birt\b|bekerja|kerja|kuliah|sekolah|punya bayi|anak|kesibukan|sibuk|full time|mengajar|guru"
KUALITAS=r"ustadz\w* \w* ?(sabar|baik|ramah|teliti|telaten|mutqin|berkompeten)|sabar|teliti|telaten|fleksibel|flexible"
SINGKAT=re.compile(r"\b(sy|yg|dgn|dg|bnyk|aq|dn|jd|jg|utk|tdk|sll|blm|krn|karna|bs|lbh|bgt|trus|kmrn)\b|\d(bln|hr)",re.I)
def skor(x):
    t=x.get('t','')
    if not t: return -100+len(x.get('d',''))/100
    s=0
    s+=3*min(2,len(re.findall(HASIL,t,re.I)))
    s+=3*min(1,len(re.findall(CERITA,t,re.I)))
    s+=2.5*min(1,len(re.findall(PERSONA,t,re.I)))
    s+=1.5*min(1,len(re.findall(KUALITAS,t,re.I)))
    L=len(t)
    s+= 2 if 90<=L<=260 else (0 if 60<=L<=340 else -4)
    s-=1.2*len(SINGKAT.findall(t))
    s-=2*len(re.findall(r"[\U0001F300-\U0001FAFF]",t))
    if re.search(r"^(kesan|pesan|kesannya)",t,re.I): s-=2
    if re.search(r"semoga|aamiin|amin\b",t,re.I): s-=1
    if not x['k']: s-=1.5
    if t.lower()==t: s-=1
    return s


def urutkan(semua):
    pilihan = []
    for nama, potongan in KURASI:
        for x in semua:
            if x not in pilihan and x["n"].lower().startswith(nama.lower()) and potongan.lower() in x.get("t", "").lower():
                pilihan.append(x)
                break
        else:
            print("PERINGATAN: kurasi tidak ditemukan:", nama)
    sisa = sorted((x for x in semua if x not in pilihan), key=lambda x: -skor(x))
    return pilihan + sisa


def info_berkas(file):
    """Dari nama berkas rekap: (periode, nama kelas, nama pengajar). Periode = bulan ke-berapa program berjalan
    (satu periode = satu bulan). Nilai yang tidak tercantum di nama berkas menjadi None/""."""
    m = re.search(r"\(P(\d+)\)|Mahkota #P?(\d+) _", file)
    periode = int(m.group(1) or m.group(2)) if m else None
    f = file.lower()
    if "pra tahsin" in f: kelas = "Pra Tahsin"
    elif "private" in f: kelas = "Privat"
    elif "muroja" in f: kelas = "Muroja'ah"
    elif "tahsin" in f: kelas = "Tahsin"
    elif "ziyadah" in f or "akhwat" in f: kelas = "Ziyadah"
    elif "mahkota.to" in f or "ikhwan" in f: kelas = "Tahfidz"
    else: kelas = ""
    g = re.search(r"\b(Ustadzah|Ust\.)\s+(.+?)\.xlsx$", file)
    guru = ""
    if g:
        nama = re.sub(r"(?<=[a-z])_(?=[a-z])", "'", g.group(2))          # Sab_ul -> Sab'ul, Muthi_ah -> Muthi'ah
        nama = re.sub(r"\s*(\(\w*\d*\)?|\+ ?\d+|_)\s*", " ", nama)
        nama = re.sub(r"\s+", " ", nama).strip(" ,")
        guru = ("Ustadzah " if g.group(1) == "Ustadzah" else "Ustadz ") + nama
    return periode, kelas, guru


def kunci_nama(nama):
    return re.sub(r"[^a-z]+", " ", nama.lower()).strip()


def main(path):
    baris = list(csv.DictReader(open(path, encoding="utf-8-sig", newline="")))
    orang, lihat = {}, set()      # kesan dan doa dari orang yang sama (nama + berkas) digabung jadi satu kartu
    for r in baris:
        teks = rapi_spasi(r["testimoni"])
        nama = kapital(r["nama"])
        if len(teks) < 12 or len(nama) < 3 or KONTAK.search(teks) or KELUHAN.search(teks) or re.search(r"[\d@]", nama):
            continue
        kunci = re.sub(r"\W+", "", teks.lower())
        if kunci in lihat:
            continue
        lihat.add(kunci)
        doa = "doa" in r["kolom"].lower()
        kk = (nama.lower(), r["file"])
        o = orang.setdefault(kk, {"n": nama, "k": "", "t": "", "d": "", "p": "umum", "_f": r["file"]})
        o["k"] = o["k"] or bersihkan_domisili(r["domisili"])
        if doa:
            o["d"] = (o["d"] + " " + teks).strip()
        else:
            o["t"] = (o["t"] + " " + teks).strip()
            o["p"] = program(r["kolom"], r["file"])
    # Lama bergabung: periode berkas ini dikurangi periode paling awal orang yang sama (nama lengkap, minimal 2 kata)
    # di seluruh rekap, ditambah 1. Hanya dihitung bila keduanya tercantum; ini batas bawah (rekap lama bisa tidak lengkap).
    awal = {}
    for r in baris:
        p = info_berkas(r["file"])[0]
        kn = kunci_nama(r["nama"])
        if p and len(kn.split()) >= 2:
            awal[kn] = min(awal.get(kn, p), p)
    semua = []
    for o in orang.values():
        periode, kelas, guru = info_berkas(o.pop("_f"))
        if kelas:
            o["kl"] = "Kelas " + kelas + (" · " + guru if guru else "")
        kn = kunci_nama(o["n"])
        if periode and kn in awal and periode - awal[kn] + 1 >= 2:
            o["b"] = periode - awal[kn] + 1
        if not o["t"]:
            o["p"] = "doa"        # hanya menulis doa
        if not o["d"]:
            del o["d"]
        semua.append(o)
    semua = urutkan(semua)

    os.makedirs("data", exist_ok=True)
    tulis = lambda nama, isi: open(nama, "w", encoding="utf-8").write(json.dumps(isi, ensure_ascii=False, separators=(",", ":")))
    tulis("data/testimoni.json", semua)
    print("CSV:", len(baris), "| lolos saring:", len(semua))
    print("per program:", dict(collections.Counter(x["p"] for x in semua)))
    print("domisili dibuang (alamat/terlalu panjang):", sum(1 for x in semua if not x["k"]))
    print("data/testimoni.json", os.path.getsize("data/testimoni.json") // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1])
