# ASSET-CHECKLIST — KOTAK TANYA Episode 3 "Petir Dulu, Guntur Belakangan"

Status: ADA = dibangun + diverifikasi di frame MP4 final (`ep03/qc/`).

## Karakter (`lib/avatar.js`, identitas terkunci)
| Item | Status | Bukti |
|---|---|---|
| BIMA, LUNA (+ buku), KWEK, PAK BLOK | ADA | f1.75, f12.0, f10.8 |
| Pose baru: **Kwek di pelukan Bima** (lompat busur + gemetar; Bima lengan memeluk) | ADA | f1.75, f28.9 |
| Pose baru: Luna **pukul dua balok** (ayunan lengan menutup, bintang di titik kontak) | ADA | f15.0, f19.05 |
| Pose baru: Bima **menangkup telinga** + menunjuk | ADA | f17.9 |
| Pose baru: Kwek **menghitung** (angguk kepala + sayap per "kwek") | ADA | f28.0 |

## Prop & efek (`ep03/scene.js`)
| Item | Status | Bukti |
|---|---|---|
| **Petir blok** (zigzag box putih MeshBasic + PointLight) di langit kanan (hook/outro) dan kiri (crane) | ADA | f0.033, f27.25, f29.7 |
| **Flash kilat**: langit + fog memutih, sun/hemi melonjak 0.45 s (profil hit–dip–hit–decay) | ADA | f0.033, f27.25 |
| **Cuaca badai** (langit navy, fog gelap, sun kebiruan 0.9) dan **mendung** (langit abu-biru, sun 1.6) — `W.skyMat` dipakai dari `lib/world.js` | ADA | f2.4 vs f13.8 |
| **Awan kotak pipi merah** (4 blok awan, mata, pipi pink, mulut) — muncul, memerah, sembunyi, buyar | ADA | f7.6 |
| **Dua balok kayu** (tangan Pak Blok → tangan Luna) | ADA | f10.8, f12.0 |
| **Cincin bunyi** (torus oranye transparan, membesar sambil merambat Luna→Bima 0.55 s) ×2 | ADA | seq_ring, f16.4 (tiba) |
| **Bintang pukulan** (oktahedron kuning mengembang 0.22 s) | ADA | f15.0, f19.05 |
| Hologram diagram: kilat→panah panjang→mata "CAHAYA = CEPAT"; gelombang+siput→panah pendek→telinga "SUARA = siput"; teks besar LAMBAT | ADA | f23.9 |
| Blok emas 14.0–15.0 (tepi jalan kanan-bawah) | ADA | f14.4 (storyboard) |

## Suara
| Item | Status |
|---|---|
| 9 VO espeak-ng (`audio/vo-ep03.sh`) + envelope | ADA |
| SFX baru (`audio/synth.js`): crack (kilat), thunder, thunder_far, clap, clap_far, rain, beep, rumble_in | ADA |
| Musik bed + jingle (sama) | ADA |
