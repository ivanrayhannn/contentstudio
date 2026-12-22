# DELIVERY — KOTAK TANYA EP 1 "Es Krim Kwek Hilang"

**File:** `KOTAK-TANYA-EP01-Es-Krim-Kwek-Hilang.mp4` — 720×1280, 30 fps, H.264 + AAC 48 kHz stereo, 30,00 s, 10,1 MB (ffprobe).
Bukti visual: `ep01/STORYBOARD-final-frames.jpg` (14 frame diekstrak dari MP4 final), `ep01/qc/seq_*.jpg` (cek gerakan antar-frame), `ep01/stills/` (still pra-render per beat).

## Gate 1 — Checklist (diisi dari dokumen prompt, bukan ditebak)
| Item | Pilihan |
|---|---|
| 1 Kit lokasi | 1E custom: **Blokmerta** (warung genteng merah, pos ronda, sawah kotak bertingkat, sungai piksel, awan kotak) |
| 2 Tema | 2A/2C Edukasi sains anak — pola Mitos vs Sains (tebakan Bima → eksperimen A vs B → jawaban Luna) |
| 3 Format | 3C dialog bersuara + teks layar (tanpa narator "aku" — mengikuti struktur dokumen, bukan default POV skill) |
| 4 Durasi | 4B tepat 30 detik, struktur 6 blok wajib dari dokumen |
| 5 Kamera | 5D custom: POV setinggi anak + Kamus Kamera Emosi (crash zoom 2×, Hitchcock 1×, tilt naik 1×, pan, tracking, crane naik) |
| 6 Engagement | "Coba di rumah: es batu di jendela vs di lemari" + teaser "Episode berikutnya: Bayangan Bima Ikut Terus!" |
| 7 Suara | TTS offline espeak-ng (lihat Kompromi) |
| 8 Pemeran | Bima, Luna, Kwek, Pak Blok (karakter tetap seri, bukan roster Habibi/Adit) |
| Musik | Sintesis sendiri: ukulele + marimba 105 BPM (CC0 by construction) |

## Gate 2 — Aset: `ep01/ASSET-CHECKLIST.md` (semua ADA, bukti still per item).
## Gate 3 — Scene table + storyboard: `ep01/SCENE-TABLE.md` + `ep01/stills/sheet*.jpg`.
## Gate 4 — Produksi
- VO: 8 baris, durasi 1,16–4,59 s, dipaskan ke grid 30 s; lip-sync dari envelope RMS 30 fps.
- Audio: 60 layer (2 musik, 8 VO, 50 SFX). Bed −43 dB saat VO (VO −16,5 dB → ±27 dB di bawah suara), duck 45% saat jingle.
- Render: 900 frame @ 0,19–0,20 s/frame (3 menit) — Chromium headless SwiftShader, Three.js r170.

## Gate 5 — QC dari frame MP4 final (timestamp bukti)
- **Frame-1 rule:** t0.03 — mangkuk + genangan + LED "?!" Kwek + judul 2 baris terbaca penuh. LOLOS.
- Stinger logo + jingle: t4.6. Hantu es + Kwek panik: t7.9. Tilt naik ke matahari: t10.6. Luna close: t11.9. Build + blok emas (14,0–15,0 pojok kiri atas): t14.5. Time-lapse + matahari tampak: t16.4. Hitchcock "Wah!": t18.6. Slip Kwek: t19.95 → t20.15 → t20.4 (berurutan: tergelincir → melayang → telentang). Hologram frontal tegak lurus, teks rata: t24.2. Two-shot kedua wajah terbaca + stiker MELELEH: t26.3. Mini matahari + es krim baru: t28.3. Crane reveal set penuh: t29.9.
- **Kata kunci MELELEH 3×:** subtitle (±23,0 s) · diagram hologram (22,3–27,0 s) · stiker besar (26,0–27,3 s). LOLOS.
- **Antar-frame (gerakan nyata, bukan geser):** `qc/seq_walk.jpg` Luna & Kwek berpindah dengan ayunan kaki (12,55–13,05 s); `qc/seq_wah.jpg` Bima condong + kaget mulai pada "Wah!" (17,5–18,1 s); `qc/seq_slip.jpg` 6 frame slip berurutan. LOLOS.
- **Ekspresi non-default terbaca:** kaget (t18.6), serius (t24.2), senang (t26.3), LED T_T/?!/panic/dizzy. LOLOS.
- **Safe zone:** semua teks kritis di x < 620, y < 1040 (subtitle y≈940, teks kecil y 955/1000, badge y 90). Stiker MELELEH y 400 tengah. LOLOS.
- **HIDUP:** awan drift, jemuran berkibar, riak sungai, burung, napas + kedip offset per tokoh, drift kamera halus (still-lock di stinger & papan frontal). Tidak ada rentang 3 s yang mati.
- **Kontinuitas prop:** genangan mangkuk tetap; Kotak A/B + atap + genangan luar tetap sampai reveal akhir (t29.9). LOLOS.
- **Identitas Roblox + set padat 3 lapis:** blok plastik datar + stud, foreground pot/pagar/sepeda, midground warung/pos ronda/tiang, background rumah/sawah/bukit/sungai (t29.9). LOLOS.
- **Phi/golden ratio:** dicek visual (subjek di garis sepertiga/phi pada hook, tebakan, Hitchcock, outro). TIDAK dicek dengan overlay grid otomatis — dilaporkan sebagai PARSIAL.

## Kompromi jujur
1. **Suara TTS robotik (espeak-ng).** Edge TTS (`speech.platform.bing.com`) ditolak proxy jaringan sesi (HTTP 403, host tidak diizinkan); Google Cloud TTS tidak bisa diakses. Semua suara tokoh = profil espeak (Bima id+m3 p75, Luna id+f2 p55, Pak Blok id+m7 p28). Mengganti suara: regenerasi 8 WAV di `audio/vo/`, jalankan `node audio/envelopes.js`, `node mix.js ep01 …` — tanpa render ulang selama durasi baris tidak berubah banyak.
2. Dialog dibuat tanpa menyebut nama sendiri; Pak Blok hanya 1 kalimat petunjuk sesuai dokumen.
3. Musik/SFX 100% sintesis kode (tidak ada rekaman CC0 eksternal — tidak perlu verifikasi lisensi).
4. Two-shot cheat (kepala menoleh ke kamera) TIDAK dipakai; two-shot 25,3–27,0 memakai blocking Bima di depan-kiri Luna.

## Paket posting
**Judul:** Es Krim Kwek HILANG?! Siapa pelakunya? 🍦☀️ | KOTAK TANYA Ep.1
**Deskripsi:** Es krim Kwek tiba-tiba jadi genangan! Bima yakin pelakunya HANTU ES, tapi Luna mengajak uji coba Kotak A vs Kotak B. Coba di rumah: taruh es batu di jendela dan di lemari, mana yang lebih cepat meleleh? Tulis jawabanmu di komentar!
**Hashtag:** #KotakTanya #SatuKotakSatuTanya #EdukasiAnak #SainsAnak #Meleleh #VideoAnak #BelajarSains #Shorts #AnimasiAnak #build_with_muse
**Catatan platform:** nyalakan label "AI-generated / altered content" saat upload (visual dan suara dibuat dengan kode/TTS). Konten untuk anak: tandai "made for kids".

## Produksi Episode 2–10
Pipeline sudah reusable: salin `ep01/` → `ep0N/`, ganti `timeline.json` (VO/SFX), tulis beat baru di `scene.js` memakai builder yang sama (`lib/avatar.js`, `lib/world.js`), sudut blok emas berbeda per episode, lalu `node render.js video ep0N …` + `node mix.js`.
