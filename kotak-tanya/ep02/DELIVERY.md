# DELIVERY — KOTAK TANYA EP 2 "Bayangan Bima Ikut Terus"

**File:** `KOTAK-TANYA-EP02-Bayangan-Bima-Ikut-Terus.mp4` — 720×1280, 30 fps, H.264 + AAC 48 kHz stereo, 30,00 s, ±9,0 MB (ffprobe).
Bukti visual: `ep02/STORYBOARD-final-frames.jpg` (16 frame dari MP4 final), `ep02/qc/seq_*.jpg` (cek gerakan antar-frame), `ep02/qc/f*.jpg`.

## Gate 1 — Checklist
Sama dengan EP 1 (Blokmerta, edukasi sains pola tebakan → eksperimen A/B → jawaban, 30 s 6 blok, Kamus Kamera Emosi, TTS espeak-ng, cast tetap). Pertanyaan episode: "Siapa yang ngikutin Bima?!" → jawaban: bayangan = tempat yang tidak kena CAHAYA.

## Gate 2 — Aset: `ep02/ASSET-CHECKLIST.md` (semua ADA). Baru di EP 2: kembaran hitam, Kwek gelap, lab pos ronda (papan, alas A, Kotak B, 2 lampu sorot berbayangan, senter), hologram CAHAYA.
## Gate 3 — Scene table: `ep02/SCENE-TABLE.md`.
## Gate 4 — Produksi
- VO 8 baris (1,33–4,44 s). Audio 69 layer (2 musik, 8 VO, 59 SFX); bed di-duck di bawah VO dan jingle.
- Render 900 frame, 189 s (0,19 s/frame rata-rata), Chromium headless SwiftShader, Three.js r170.

## Gate 5 — QC dari frame MP4 final
- **Frame-1 rule:** t0.03 — Bima lari + bayangan panjang ke arah kamera + Kwek + judul 2 baris terbaca. LOLOS.
- Stinger t4.5 · kembaran hitam (crash zoom #1) t7.4 · tilt naik matahari t10.6 · Luna close 85mm t11.6 · build + blok emas t14.4 · lampu A + bayangan Kwek tajam t15.6 · Hitchcock Bima t18.6 · Kwek injak bayangan (crash zoom #2) t20.1 · hologram frontal tegak lurus t24.0 · two-shot + stiker CAHAYA t26.2 · bayangan bebek raksasa dari senter t27.9 · crane reveal t29.9.
- **Kata kunci CAHAYA 3×:** subtitle (24,6–26,5 s) · diagram hologram (21,6–27,0 s) · stiker besar (26,0–27,3 s). LOLOS.
- **Antar-frame:** `qc/seq_hookrun.jpg` lari dengan ayunan kaki + bayangan ikut tiap langkah (0,5–1,0 s); `qc/seq_twin.jpg` kembaran naik dari tanah bertahap (7,0–7,5 s); `qc/seq_stomp.jpg` lompatan injak bayangan berurutan, posisi geser ke kiri (19,9–20,4 s); `qc/seq_wings.jpg` sayap membentang bertahap + bayangan di papan tumbuh (27,6–28,4 s). LOLOS.
- **Cahaya mengikuti emosi:** siang cerah → lab redup dengan lampu sorot tunggal → gelap total saat lampu mati → senter sebagai sumber tunggal di outro. LOLOS.
- **Safe zone:** subtitle y≈940, teks kecil y 955/1000 dan y 190–274 kiri, badge kiri atas, stiker tengah. Tidak ada teks kritis di strip kanan/bawah. LOLOS.
- **HIDUP:** awan, jemuran, burung, napas + kedip offset, LED Kwek berkedip, lampu B bergoyang, drift kamera halus (still-lock di stinger & papan frontal). LOLOS.
- **Phi:** dicek visual, tanpa overlay otomatis — PARSIAL (sama seperti EP 1).

## Catatan teknis & kompromi jujur
1. **Suara TTS espeak-ng** (sama seperti EP 1; Edge TTS/Google TTS diblokir proxy). Profil per tokoh tetap.
2. **Bayangan matahari di SwiftShader**: shadow directional hanya stabil bila matahari ditempatkan relatif titik fokus shot dengan rentang depth pendek → ditambah `W.setSunAt()` di `lib/world.js` (EP 1 tetap pakai `setSun`, hasil EP 1 tidak berubah). Bayangan hook sengaja diperkuat (matahari rendah dari belakang-kiri, ambient turun) karena bayangan adalah "tokoh" episode ini.
3. Outro memakai **senter** (bukan lampu A) agar bayangan Kwek membesar di papan — sesuai teks "Coba di rumah: senter + tangan di tembok".
