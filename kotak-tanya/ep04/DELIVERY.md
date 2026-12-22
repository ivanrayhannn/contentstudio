# DELIVERY — KOTAK TANYA EP 4 "Perahu Blok Tenggelam"

**File:** `KOTAK-TANYA-EP04-Perahu-Blok-Tenggelam.mp4` — 720×1280, 30 fps, H.264 + AAC 48 kHz, 30,00 s, ±9,9 MB.
Bukti visual: `ep04/STORYBOARD-final-frames.jpg` (16 frame dari MP4 final), `ep04/qc/seq_*.jpg`, `ep04/qc/f*.jpg`.

## Gate 1–3
Checklist sama dengan EP 1–3. Scene table: `ep04/SCENE-TABLE.md`. Aset: `ep04/ASSET-CHECKLIST.md` (semua ADA; baru: perahu batu & perahu daun, muka sungai cemberut, kolam uji 2 bagian, batu/kayu/mangkuk batu, gelembung, hologram TERAPUNG, SFX air).

## Gate 4 — Produksi
- VO 10 baris espeak-ng (0,9–6,0 s; jawaban Luna dipadatkan ke 5,99 s). Audio 65 layer (2 musik, 10 VO, 53 SFX). SFX air baru disintesis (blub, splash, plop, bubbles).
- Render 900 frame ±155 s (0,17 s/frame); dirender 3× (revisi blok emas & teks outro).

## Gate 5 — QC dari frame MP4 final
- **Frame-1 rule:** t0.03 — perahu batu sudah miring di air + judul 2 baris "KOK YANG KECIL MENANG?!" terbaca, Bima & Kwek di frame. LOLOS.
- Perahu tenggelam + tangan ke kepala t0.9 · perahu daun melaju t1.7/2.5 · muka sungai cemberut t6.5 · batu dilempar t7.6 · tangan Pak Blok "mangkuk" t10.9 · Luna close t12.3 · kolam uji pop t13.7 · batu tenggelam + gelembung t14.8 · kayu ngapung t15.8 · Hitchcock Bima t17.6 · mangkuk di tangan t19.2 · mangkuk ngapung t20.5 · Kwek di mangkuk t21.7 · hologram frontal t25.0 · stiker TERAPUNG t26.6 · mangkuk miring t28.3 · Kwek pasrah tenggelam t29.3 · crane sungai t29.9.
- **Kata kunci TERAPUNG ≥3×:** label kecil 20,3 s · subtitle 25,0–25,6 s · hologram 22,2–27,4 s · stiker besar 26,3 s. LOLOS.
- **Gerak antar-frame:** `seq_sink` (perahu miring bertahap + gelembung), `seq_drop` (batu jatuh → tenggelam, lengan Luna kembali), `seq_jump` (Kwek lompat busur ke mangkuk, mangkuk turun sedikit saat mendarat), `seq_tilt` (mangkuk miring → Kwek panik → tenggelam tenang). Langkah jalan 11.9–13.85 pakai walk cycle (tidak meluncur).
- **Blok emas 14.0–15.0:** skala 0,4 di bibir belakang kolam — terlihat di t14.2 (high angle) dan t14.8 (shot tetes) tanpa menutupi Kotak A. Versi pertama (ukuran penuh) menutupi batu yang jatuh → diperkecil & dirender ulang.
- **Safe zone:** subtitle y≈940 & stiker di tengah; label kecil kiri-atas; tag episode kiri-atas. Teks outro "Coba di rumah" digeser ke 28,4 s agar tidak tumpang-tindih ekor subtitle Luna (ditemukan di QC frame 28,2 render pertama). LOLOS.
- **Cahaya ikut emosi:** siang cerah stabil (brief: sungai siang); hologram cyan menyinari wajah Luna di beat jawaban.
- **Phi check:** subjek utama (perahu, muka sungai, kolam, mangkuk) di ⅓–⅔ frame; hologram frontal simetris (pengecualian reveal). Sebagian.

## Kompromi jujur
- Suara: espeak-ng (TTS robotik; Edge/Google TTS diblokir proxy). Profil tetap per tokoh. Ganti di Video Studio bila ada TTS lebih baik.
- Pelangi/air: air kolam pakai material transparan datar, tanpa refraksi.
