# ASSET-CHECKLIST — KOTAK TANYA Episode 1 "Es Krim Kwek Hilang"

Status: ADA = dibangun + diverifikasi di still read-back (folder `ep01/stills/`). Semua aset dibangun dengan kode (Three.js), orisinal, tanpa aset/logo Roblox resmi.

## Karakter (builder: `lib/avatar.js`)
| Item | Status | Bukti |
|---|---|---|
| BIMA — kaos oranye + strip putih, celana biru, rambut hitam jabrik (7 blok spike), mata bulat besar, pipi merah | ADA | t6.50, t18.00 |
| LUNA — jilbab ungu muda (hood 5 panel + drape bahu), gaun ungu, kacamata bulat (tekstur wajah), BUKU KOTAK biru di tangan kiri | ADA | t11.80, t22.50 |
| KWEK — bebek robot kuning kotak, panel LED navy di kepala, paruh oranye, antena bulb cyan, tombol dada merah, sayap & kaki animasi | ADA | t0.03, t20.00, t28.20 |
| PAK BLOK — skala 1.22, kaos hijau, celemek krem, kumis + alis tebal (tekstur), rambut cokelat gelap | ADA | t9.80 |
| Set ekspresi manusia: senyum · kaget · takut · serius · sedih · senang, × mulut 0/1/2 (lip-sync dari envelope VO) × kedip | ADA | kaget t18.00, serius t22.50, senang t26.20, mulut terbuka t11.80 |
| Set LED Kwek: normal · ?! · T_T · ^^ · dizzy · panic · sus · blink | ADA | ?! t0.03, panic t8.00/t20.00, ?! t28.20 |
| Rig gerak: walk cycle lengan–kaki berlawanan + bob + sway, idle napas 3.4 s offset per tokoh, kedip seeded, kwek waddle-run, smoothing arah hadap antar frame | ADA | t13.00 (Luna & Kwek berjalan) |

## Dunia Blokmerta (kit: `lib/world.js`)
| Item | Status | Bukti |
|---|---|---|
| Baseplate rumput + stud InstancedMesh (yard 12×9 m, jalan tanah 40×2.4 m) | ADA | t13.00 |
| WARUNG PAK BLOK — papan kayu selang-seling, atap genteng merah bertingkat, papan nama terbaca, etalase, 7 toples warna, bungkus jajanan + rel gantung, lampu gantung | ADA | t6.50, t9.80 |
| Meja + bangku luar warung (lokasi es krim) | ADA | t0.03 |
| POS RONDA — panggung, 4 tiang, atap limas merah, kentongan, pot | ADA | t13.00 (kiri atas) |
| Tiang listrik + kabel melengkung (Tube), tali jemuran + 3 kain berkibar | ADA | t16.60 (kabel), t29.80 |
| Pot bunga ×3 (foreground), pagar putih, peti kayu ×2, tong biru, sepeda | ADA | t29.80 |
| 5 rumah warna pastel + jendela menyala, 9 pohon (kotak & palem) | ADA | t29.80 |
| Sawah kotak bertingkat 6 teras + barisan padi, bukit 5, sungai piksel + 24 riak bergerak | ADA | t29.80 |
| Langit gradien shader, awan kotak 7 gugus (drift), 3 burung | ADA | t6.50 |
| Cahaya: key sun directional (bayangan 2048) + hemisphere + bounce fill hijau | ADA | semua still |
| Blok matahari tampak (fog off; diperbesar di beat tilt-up & time-lapse) | ADA | t10.90, t16.60 |
| BLOK EMAS easter egg (0.5 m, emissive) — 14.0–15.0 s, pojok kiri-atas shot build | ADA | t14.50 |

## Properti episode
| Item | Status | Bukti |
|---|---|---|
| Mangkuk es krim biru + genangan putih + tetesan di meja + sendok | ADA | t0.03 |
| HANTU ES — tubuh putih transparan, gigi es krim pink/krem, topi cone | ADA | t8.00 |
| KOTAK A (oranye) & KOTAK B (biru) — label terbaca, lantai biru muda, genangan tumbuh, es krim (cone + 2 scoop + ceri) meleleh | ADA | t16.60, t17.30 |
| Atap kit 4 tiang + genteng untuk Kotak B | ADA | t16.60 |
| Genangan luar Kotak A (tempat Kwek terpeleset) | ADA | t20.00 |
| Buku Kotak membuka 2 sisi + hologram diagram cyan (matahari → PANAS → es krim → MELELEH → air) + backing gelap + point light cyan | ADA | t22.50, t24.00 |
| Es krim baru Kwek (hijau) di sayap kanan | ADA | t28.20 |
| Mini matahari pengejar + rays + point light | ADA | t28.20 |
| Panggung stinger: latar kuning pastel, kubus "?" oranye berputar, 26 konfeti blok | ADA | t4.50 |

## Audio (semua sintesis kode / TTS offline; tidak ada sampel berlisensi)
| Item | Status | Sumber |
|---|---|---|
| VO 8 baris Bahasa Indonesia (Bima, Luna, Pak Blok, jingle) | ADA | espeak-ng (offline). **Edge TTS diblokir jaringan sesi** — lihat catatan |
| Musik bed ukulele (Karplus-Strong) + marimba + shaker, 105 BPM, C mayor, 31 s | ADA | `audio/synth.js` |
| Jingle 3 s "Satu kotak, satu tanya" marimba + bel | ADA | `audio/synth.js` |
| SFX 22 buah: tok, pop, whoosh, ding, chime, boing, splat, buyar, sunpop, slip, step, sizzle, riser, page, holo, bigsticker, kwek ×6 varian | ADA | `audio/synth.js` |
| Envelope lip-sync per VO (30 fps) | ADA | `audio/envelopes.json` |

## Teks layar / overlay (`lib/overlay.js`)
| Item | Status |
|---|---|
| Font bulat Baloo 2 ExtraBold (OFL, dari Google Fonts) | ADA |
| Judul hook 2 baris kuning outline hitam, tampil penuh sejak frame 1 | ADA |
| Subtitle per kata: kuning outline hitam, kata aktif stiker kuning teks hitam + spring pop, maks 2 baris, tidak muncul sebelum suaranya, terputus saat segmen berikut mulai | ADA |
| Stinger teks "KOTAK TANYA" per huruf + pil tagline | ADA |
| Badge "EP 1 · Es Krim Kwek Hilang" kiri atas 6–27 s | ADA |
| Label time-lapse (KOTAK A / KOTAK B) | ADA |
| Stiker besar MELELEH (kemunculan ke-3 kata kunci) 26.0–27.3 s | ADA |
| Teks kecil "Coba di rumah…" + "Episode berikutnya…" di zona aman | ADA |

## Catatan gate
- Tidak ada aset yang ditemukan hilang saat/ setelah render (gate tidak gagal).
- Kompromi jujur: suara TTS espeak-ng (robotik). Edge TTS `speech.platform.bing.com` ditolak proxy sesi (HTTP 403, host tidak diizinkan); gcloud TTS tidak tersedia. Mengganti ke suara neural hanya perlu regenerasi 8 file WAV + `envelopes.json`, lalu mix ulang (render video tidak perlu diulang kecuali durasi baris berubah).
