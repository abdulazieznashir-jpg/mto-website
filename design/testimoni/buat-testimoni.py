#!/usr/bin/env python3
"""Mengubah CSV testimoni peserta menjadi dua berkas JSON untuk website.

Pemakaian:  python3 -I design/testimoni/buat-testimoni.py  <berkas.csv>
Keluaran :  data/testimoni.json          (semua testimoni yang lolos saring, untuk halaman /testimoni)
            data/testimoni-pilihan.json  (sekitar 48 pilihan, untuk pita di halaman utama dan halaman iklan)

Aturan penyaringan (privasi dan mutu):
- Domisili HANYA dipakai bila berupa kota/kabupaten/provinsi. Bila memuat nama jalan, RT/RW, nomor, blok,
  perumahan, dan sejenisnya, domisili dibuang (tidak pernah ditampilkan).
- Testimoni yang memuat nomor telepon, tautan, atau @akun dibuang.
- Testimoni berisi kritik/saran/keluhan tidak masuk daftar pilihan (tetap boleh ada di halaman lengkap
  hanya jika tidak bernada keluhan).
- Isi testimoni TIDAK diubah, hanya dirapikan spasinya. Nama ditulis ulang dengan huruf kapital awal kata
  bila aslinya semua huruf besar/kecil.
"""
import csv, json, re, sys, os, random, collections

csv.field_size_limit(10 ** 7)
KELUHAN = re.compile(r"\b(saran|kurang|sayang(nya)?|tolong|mohon|kendala|kecewa|lambat|telat|sulit|susah|masalah|keluhan|komplain|tapi|namun|andai|seandainya|kalau boleh)\b", re.I)
KONTAK = re.compile(r"(\+?62|\b08)\d{7,}|https?://|www\.|@\w+", re.I)
ALAMAT = re.compile(r"\b(jl|jalan|jln|gg|gang|rt|rw|no|nomor|blok|perum|perumahan|komplek|kompleks|komp|desa|dusun|dsn|ds|kel|kelurahan|kec|kecamatan|rumah|apartemen|apt|asrama|pondok|ponpes|pesantren|kost|kos|lantai|lt)\b\.?", re.I)
KATA_BAIK = ("alhamdulillah", "bermanfaat", "membantu", "semangat", "tajwid", "ustadzah", "ustadz", "ustazah", "sabar", "mudah",
             "fleksibel", "hafalan", "bacaan", "makhraj", "muroja", "ziyadah", "tahsin", "terima kasih", "jazakumullah", "barakallah", "senang", "nyaman", "ramah")


def rapi_spasi(s):
    return re.sub(r"\s+", " ", s.replace(" ", " ")).strip()


def kapital(s):
    s = rapi_spasi(s)
    if s.isupper() or s.islower():
        s = " ".join(w[:1].upper() + w[1:].lower() for w in s.split(" "))
    return s


def bersihkan_domisili(d):
    d = rapi_spasi(d)
    if not d or re.search(r"\d", d) or ALAMAT.search(d):
        return ""
    bagian = [kapital(b) for b in d.split(",") if b.strip()][:3]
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


def main(path):
    baris = list(csv.DictReader(open(path, encoding="utf-8-sig", newline="")))
    semua, lihat = [], set()
    for r in baris:
        teks = rapi_spasi(r["testimoni"])
        nama = kapital(r["nama"])
        if len(teks) < 12 or len(nama) < 3 or KONTAK.search(teks) or re.search(r"[\d@]", nama):
            continue
        kunci = re.sub(r"\W+", "", teks.lower())
        if kunci in lihat:
            continue
        lihat.add(kunci)
        semua.append({"n": nama, "k": bersihkan_domisili(r["domisili"]), "t": teks, "p": program(r["kolom"], r["file"])})
    # urutan tetap acak-tetap (seed) agar hasil sama setiap dijalankan
    random.Random(7).shuffle(semua)

    # pilihan untuk halaman utama: kesan yang jelas, 70-230 huruf, tanpa nada keluhan, satu orang satu kali
    def skor(x):
        t = x["t"].lower()
        s = sum(1 for k in KATA_BAIK if k in t)
        return s + (1 if x["k"] else 0) + (1 if 90 <= len(x["t"]) <= 200 else 0)
    kandidat = [x for x in semua if x["p"] != "doa" and 70 <= len(x["t"]) <= 230 and not KELUHAN.search(x["t"])]
    kandidat.sort(key=skor, reverse=True)
    pilihan, nama_dipakai, per_program = [], set(), collections.Counter()
    batas = {"tahsin": 14, "ziyadah": 14, "muroja'ah": 14, "umum": 14}
    for x in kandidat:
        kn = x["n"].lower()
        if kn in nama_dipakai or per_program[x["p"]] >= batas.get(x["p"], 10):
            continue
        pilihan.append(x); nama_dipakai.add(kn); per_program[x["p"]] += 1
        if len(pilihan) >= 48:
            break
    random.Random(11).shuffle(pilihan)

    os.makedirs("data", exist_ok=True)
    tulis = lambda nama, isi: open(nama, "w", encoding="utf-8").write(json.dumps(isi, ensure_ascii=False, separators=(",", ":")))
    tulis("data/testimoni.json", semua)
    tulis("data/testimoni-pilihan.json", pilihan)
    print("CSV:", len(baris), "| lolos saring:", len(semua), "| pilihan:", len(pilihan))
    print("per program (semua):", dict(collections.Counter(x["p"] for x in semua)))
    print("per program (pilihan):", dict(per_program))
    print("domisili dibuang (alamat/terlalu panjang):", sum(1 for x in semua if not x["k"]))
    for nama in ("data/testimoni.json", "data/testimoni-pilihan.json"):
        print(nama, os.path.getsize(nama) // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1])
