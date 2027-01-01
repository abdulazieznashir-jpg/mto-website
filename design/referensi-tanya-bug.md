# Dasar fitur: bertanya ke orang yang tepat soal laporan bug

**Batas bukti:** sumber di bawah dibaca dari ringkasan hasil pencarian. Halaman aslinya belum bisa dibuka dari tempat kerja ini, jadi angka perlu dicek ulang sebelum dikutip ke luar. Penelitian bug berasal dari proyek perangkat lunak besar, bukan lembaga tahfizh.

| Keputusan | Dasar | Jenis |
|---|---|---|
| Bertanya langsung dari laporan, bukan lewat chat terpisah | 947 pertanyaan di 600 laporan bug; keterlibatan pelapor penting ([Breu dkk. 2010](https://thomas-zimmermann.com/publications/files/breu-cscw-2010.pdf)) | Penelitian |
| Orang yang tepat dipilih sejak awal, lengkap dengan urusannya | 37–44% bug dipindah tangan dan setiap pindah menambah waktu ([Jeong dkk. 2009](https://thomas-zimmermann.com/publications/files/jeong-esecfse-2009.pdf)) | Penelitian |
| Boleh diteruskan, tetapi paling banyak 3 orang dan tidak bisa bolak-balik | Pindah tangan tidak selalu buruk, sering untuk mencari orang yang tahu ([Guo dkk., "Not My Bug"](https://www.microsoft.com/en-us/research/?p=160539)). Batas 3 orang: pertimbangan sendiri | Penelitian + opini |
| Tombol "Saya tidak tahu" | Pilihan "tidak tahu" mengurangi jawaban asal, tetapi membuatnya lebih sering dipilih ([Pew](https://www.pewresearch.org/decoded/2023/09/06/how-adding-a-dont-know-response-option-can-affect-cross-national-survey-results.md)) | Penelitian survei |
| Setelah "tidak tahu", diminta memilih siapa yang mungkin tahu | Supaya pertanyaan tetap berjalan | Opini |
| Satu pertanyaan dipegang satu orang | Kejelasan pemilik tiket ([Intercom](https://www.intercom.com/learning-center/ticket-escalation), [Zendesk](https://www.zendesk.co.uk/blog/escalation-management)) | Praktik umum |
| Bertanya ke orang lain tanpa memindahkan laporan | [Zendesk side conversations](https://www.zendesk.com/blog/customer-service/support/collaborate-across-ecosystem-side-conversations/) | Praktik umum |
| Pengingat setelah 12 jam, paling banyak 2 kali, jam 08–20 WIB | Pengingat membantu, terlalu banyak mengganggu ([Behavioral Scientist](https://behavioralscientist.org/the-hidden-costs-of-reminders/)). Angkanya: pertimbangan sendiri | Penelitian + opini |
| Ketik bebas dan tombol, dua-duanya | Tidak ditemukan penelitian yang membandingkan langsung; mengikuti permintaan pemilik | Permintaan pemilik |

**Cara menilai berhasil tidaknya:** bandingkan lama dari pertanyaan sampai jawaban (`laporan_bug_pesan`), sebelum dan sesudah, setelah 2–4 minggu. Bila "tidak tahu" lebih dari separuh jawaban, pemilihan orangnya perlu dibenahi.
