# ASSET-CHECKLIST — KOTAK TANYA Episode 5 "Pelangi di Selang Pak Blok"

Status: ADA = dibangun + diverifikasi di frame MP4 final (`ep05/qc/`).

## Karakter (`lib/avatar.js`, identitas terkunci)
| Item | Status | Bukti |
|---|---|---|
| BIMA, LUNA (+ buku), KWEK, PAK BLOK | ADA | f1.7, f12.3, f9.9, f27.9 |
| Pose baru: Bima **membeku di tengah langkah** | ADA | f0.9 |
| Pose baru: Pak Blok **menyemprot dengan selang** (nozzle di tangan kanan, tangan kiri pegang selang); **menunjuk matahari + menaungi mata** | ADA | f0.03, f9.9 |
| Pose baru: Luna **menyemprot botol** berdenyut | ADA | f15.0 |
| Pose baru: Kwek **berputar mencari posisi**; **bersin** (ancang-ancang → sentak gepeng → pusing) | ADA | seq_putar, seq_bersin |

## Prop & efek (`ep05/scene.js`)
| Item | Status | Bukti |
|---|---|---|
| **Kebun Pak Blok** (bedeng tanah + 6 tanaman bunga blok) | ADA | f0.9, f6.5 |
| **Keran + selang 16 ruas** mengikuti tangan (CatmullRom tiap frame); **mode menyala warna-warni** (emissive per ruas + PointLight) | ADA | f7.9 |
| **Nozzle selang** · **botol semprot** Luna | ADA | f0.9, f15.0 |
| **Semprotan air** (partikel bola kecil, lengkung + gravitasi) ×2 | ADA | f0.9, f15.0 |
| **Pelangi** 7 busur torus (hook r0,6 · Kotak B r0,62 · outro r1,0) billboard ke kamera, alpha terkendali | ADA | f0.03, f18.8, f27.9 |
| **Payung teduh** (tiang + atap bergaris, bayangan jatuh ke Kotak A) | ADA | f13.6, f15.0 |
| KOTAK A / KOTAK B (`testBox`) berisi tanaman kecil | ADA | f13.6, f18.8 |
| **Tetesan** basah Kwek + semburan bersin; **percikan bintang** selang | ADA | f27.9, f28.9, f7.9 |
| **Hologram CAHAYA PUTIH → tetesan → kipas 7 WARNA** | ADA | f25.0 |
| Blok emas (skala 0,4 di bibir Kotak A) 14.0–15.0 | ADA | f14.3 |
| Stiker WARNA · HACHIM! · label A/B · teks outro | ADA | f26.5, f28.9 |

## Audio (`audio/`)
| Item | Status | Bukti |
|---|---|---|
| VO 9 baris espeak-ng (`audio/vo-ep05.sh`) | ADA | `audio/vo/ep05_*.wav` |
| SFX baru: **spray, sneeze, sparkle, drip** (`audio/synth.js`) | ADA | `audio/sfx/*.wav` |
| music_bed + jingle | ADA | timeline.json |
