# ASSET-CHECKLIST — KOTAK TANYA Episode 2 "Bayangan Bima Ikut Terus"

Status: ADA = dibangun + diverifikasi di still read-back / frame MP4 final (`ep02/qc/`). Semua aset kode (Three.js), orisinal.

## Karakter (builder: `lib/avatar.js` — identitas terkunci dari EP 1)
| Item | Status | Bukti |
|---|---|---|
| BIMA, LUNA (+ BUKU KOTAK), KWEK, PAK BLOK — look EP 1 tanpa perubahan | ADA | f0.033, f6.5, f11.6, f10.6 |
| **Kembaran hitam Bima** (`darkenAvatar`: semua material MeshBasic hitam, tanpa cahaya) muncul dari tanah 7.0–9.35 | ADA | f7.4 |
| **Kwek gelap** di Kotak B (hanya LED yang menyala) | ADA | f15.6 (kanan) |
| Ekspresi: senyum · kaget · serius · senang; LED Kwek: normal · ?! · ^^ · panic · dizzy · sus · blink | ADA | f18.6 (kaget), f20.1 (panic), f27.9 (sus/^^) |

## Lab bayangan di POS RONDA (`ep02/scene.js`, koordinat lokal pos ronda)
| Item | Status | Bukti |
|---|---|---|
| Rel depan pos ronda dilepas (jalur masuk Kwek) | ADA | f14.4 |
| Papan putih 2.4×1.5 m (receiveShadow) + bingkai kayu + kaki | ADA | f14.4, f27.9 |
| Alas oranye KOTAK A 1.2×1.2 + label "KOTAK A" (tekstur teks) | ADA | f15.6 |
| KOTAK B: kotak biru terbuka depan, interior hitam MeshBasic + label "KOTAK B" | ADA | f14.4, f15.6 |
| LAMPU SOROT A (tiang 2.0 m, kepala blok, bohlam, saklar merah; SpotLight 320, castShadow 1024, aim ke alas) — depan-kiri | ADA | f15.6 (bayangan Kwek di alas) |
| LAMPU SOROT B (tiang 1.25 m, kanan, rendah, bergoyang 19.3–21.3) | ADA | f20.1 |
| **SENTER** (silinder abu, kepala, lensa, tombol merah; SpotLight 38, castShadow) tergeletak di alas, rendah → bayangan raksasa di papan | ADA | f27.9 |
| Hologram diagram: lampu → sinar CAHAYA → blok bebek → BAYANGAN gelap; teks besar CAHAYA | ADA | f24.0 |
| Matahari blok membesar saat tilt naik (9.35–11.2) | ADA | f10.6 |
| Blok emas 14.0–15.0 (lantai pos ronda kanan-depan) | ADA | f14.4 |

## Dunia & pencahayaan
| Item | Status | Bukti |
|---|---|---|
| Blokmerta kit EP 1 (warung, pos ronda, jalan, rumah, sawah, bukit, sungai, awan, jemuran, burung) | ADA | f29.9 |
| `W.setSunAt(dir, focus)` — matahari ditempatkan relatif titik fokus shot, frustum bayangan 24×24 m, far 25 (bayangan matahari stabil di semua shot) | ADA | f1.0, f14.4 |
| Hook: matahari rendah dari belakang-kiri → bayangan panjang Bima ke arah kamera; ambient diturunkan (hemi 0.42) | ADA | f0.033, f1.0 |
| Beat lab: ambient redup (hemi 0.28, bounce 0.12, sun 0.9) agar lampu sorot dominan | ADA | f15.6, f20.1 |

## Suara
| Item | Status |
|---|---|
| 8 VO espeak-ng (`audio/vo-ep02.sh`), envelope lip-sync (`audio/envelopes.json`) | ADA |
| Musik bed ukulele+marimba 105 BPM + jingle (sintesis `audio/synth.js`) | ADA |
| SFX: step, whoosh, kwek_q, pop, riser, kwek_long, buyar, page, tok, boing, ding, holo, kwek_happy, kwek_panic, bigsticker, chime, kwek | ADA |
