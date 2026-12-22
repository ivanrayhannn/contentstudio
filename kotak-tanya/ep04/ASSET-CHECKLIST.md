# ASSET-CHECKLIST — KOTAK TANYA Episode 4 "Perahu Blok Tenggelam"

Status: ADA = dibangun + diverifikasi di frame MP4 final (`ep04/qc/`).

## Karakter (`lib/avatar.js`, identitas terkunci)
| Item | Status | Bukti |
|---|---|---|
| BIMA, LUNA (+ buku), KWEK, PAK BLOK | ADA | f1.7, f12.3, f10.9, f21.7 |
| Pose baru: Bima **kedua tangan ke kepala** saat perahu tenggelam | ADA | f0.9, f1.7 |
| Pose baru: Pak Blok **merentang tangan membentuk mangkuk** | ADA | f10.9 |
| Pose baru: Luna **jangkau-jatuhkan benda ke kolam** (batu, kayu, mangkuk) | ADA | f14.3, f19.2, f20.5 |
| Pose baru: Kwek **lompat busur ke mangkuk + dada membusung**; **panik miring + pasrah tenggelam** | ADA | seq_jump, seq_tilt, f29.3 |

## Prop & efek (`ep04/scene.js`)
| Item | Status | Bukti |
|---|---|---|
| **Perahu batu** (lambung abu + tiang + bendera merah) — miring & tenggelam | ADA | f0.03, f0.9 |
| **Perahu daun** Kwek (daun hijau + tangkai) — melaju melintas | ADA | f0.9, f2.5 |
| **Muka sungai cemberut** (tekstur canvas di permukaan air, pop + buyar) | ADA | f6.5, f7.6 |
| **Batu lemparan sungai** (busur ke tepi, mendarat) | ADA | f7.6–f8.5 |
| **Kolam uji 2 bagian** (dinding biru, air transparan, sekat, label KOTAK A/B) | ADA | f13.7, f14.8 |
| **Batu kecil** (tenggelam, gelembung) · **kayu besar** (mengapung, goyang) | ADA | f14.8, f15.8 |
| **Mangkuk batu** (alas + 4 dinding rendah; versi tangan Luna + versi kolam) | ADA | f19.2, f20.5, f21.7 |
| **Gelembung** (6 bola putih, semburan bertahap) | ADA | f0.9, f14.8, f29.3 |
| **Hologram BOLA tenggelam vs MANGKUK lebar · TERAPUNG** (garis air, panah merah/hijau) | ADA | f25.0 |
| Blok emas (skala 0,4 di bibir belakang kolam) 14.0–15.0 | ADA | f14.2, f14.8 |
| Stiker TERAPUNG · label kecil A/B · teks outro | ADA | f26.6, f15.8, f29.3 |

## Audio (`audio/`)
| Item | Status | Bukti |
|---|---|---|
| VO 10 baris espeak-ng (`audio/vo-ep04.sh`): Bima id+m3, Luna id+f2, Pak Blok id+m7, jingle id+f4 | ADA | `audio/vo/ep04_*.wav`, envelopes.json |
| SFX baru pack air: **blub, splash, plop, bubbles** (`audio/synth.js`) | ADA | `audio/sfx/*.wav` |
| music_bed 105 BPM ukulele+marimba (gain 0,13) + jingle | ADA | timeline.json |
