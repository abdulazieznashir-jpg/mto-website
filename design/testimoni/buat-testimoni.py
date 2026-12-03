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
        o = orang.setdefault(kk, {"n": nama, "k": "", "t": "", "d": "", "p": "umum"})
        o["k"] = o["k"] or bersihkan_domisili(r["domisili"])
        if doa:
            o["d"] = (o["d"] + " " + teks).strip()
        else:
            o["t"] = (o["t"] + " " + teks).strip()
            o["p"] = program(r["kolom"], r["file"])
    semua = []
    for o in orang.values():
        if not o["t"]:
            o["p"] = "doa"        # hanya menulis doa
        if not o["d"]:
            del o["d"]
        semua.append(o)
    # urutan tetap acak-tetap (seed) agar hasil sama setiap dijalankan
    random.Random(7).shuffle(semua)

    os.makedirs("data", exist_ok=True)
    tulis = lambda nama, isi: open(nama, "w", encoding="utf-8").write(json.dumps(isi, ensure_ascii=False, separators=(",", ":")))
    tulis("data/testimoni.json", semua)
    print("CSV:", len(baris), "| lolos saring:", len(semua))
    print("per program:", dict(collections.Counter(x["p"] for x in semua)))
    print("domisili dibuang (alamat/terlalu panjang):", sum(1 for x in semua if not x["k"]))
    print("data/testimoni.json", os.path.getsize("data/testimoni.json") // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1])
