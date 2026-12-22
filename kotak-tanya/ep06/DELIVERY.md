# KOTAK TANYA — Episode 6 "Tanaman Pos Ronda Layu" — DELIVERY

**File:** `KOTAK-TANYA-EP06-Tanaman-Pos-Ronda-Layu.mp4` — 720×1280, 30 fps, H.264 + AAC, 30.00 s, ±7.2 MB (ffprobe).
**Kata kunci:** CAHAYA (label 20.8 s · caption 22–27 s · hologram 22.6–27.4 s · stiker besar 26.6 s → ≥3×).
**Easter egg:** blok emas 14.0–15.0 s di meja kerja (sudut kiri-bawah frame, beat siram Kotak A).

## Struktur 6 blok (wajib)
| Blok | Waktu | Isi |
|---|---|---|
| HOOK | 0–3 | Judul dari frame 1 "KENAPA YANG INI SEDIH?!"; dua pot di pos ronda: satu segar kena sinar jendela, satu pucat; Bima membungkuk lalu berbalik ke kamera pada "SEDIH" |
| STINGER | 3–6 | Logo + jingle |
| TEBAKAN | 6–9 | Bima: "Tanamannya kangen temannya yang di luar!" — gag hati terbang antar pot, buyar |
| PETUNJUK | 9.2–11.8 | Pak Blok menyiram dua pot sama banyak: "Dua-duanya disiram. Bedanya cuma SATU." + ZOOM OBJEK jendela (frontal) |
| EKSPERIMEN | 13.1–21.6 | Luna: Kotak A dekat jendela vs Kotak B di lemari tertutup, disiram sama; HARI 1–2–3 time-lapse; Kwek buka lemari → tunas B pucat & miring |
| JAWABAN | 21.9–27.4 | Luna + hologram AIR + CAHAYA → MAKANAN; stiker CAHAYA |
| OUTRO | 27.5–30 | Kwek memindahkan Kotak B ke jendela, pakai kacamata hitam; "Coba di rumah" + teaser EP7; crane out |

## Gate (internal, full-auto)
- Gate 1 Checklist: brief EP6 dari .md (hook, tebakan, eksperimen, jawaban, outro, coba di rumah, teaser) — dipenuhi.
- Gate 2 Aset: `ASSET-CHECKLIST.md` — semua ADA (pot sedih/segar, lemari berpintu, tunas, gembor, kacamata Kwek, hologram diagram cahaya, VO 8 baris, SFX 61 cue).
- Gate 3 Scene table + storyboard: `SCENE-TABLE.md` (13 beat, kolom Gerakan Tokoh + Kata Pemicu, kamera angle·lens·light, HIDUP, SFX); stills 5 ronde sebelum render.
- Gate 4 Produksi: VO espeak-ng (durasi terukur di `audio/vo-ep06.sh`), musik bed ukulele+marimba sintesis + jingle, SFX sintesis sendiri (CC0-setara, dibuat di `audio/synth.js`).
- Gate 5 QC final (frame dari MP4 final, `qc/`): lihat di bawah.

## QC dari MP4 final (bukti timestamp)
- Frame-1 rule: f0.03 — judul terbaca + keanehan (pot pucat di samping Bima, pot segar di berkas cahaya, Kwek) ✔
- Hook re-render: Bima berbalik ke kamera pada "SEDIH" dengan wajah penuh di frame (seq_sedih 1.2→2.2) ✔ (render pertama memotong kepala Bima; kamera hook dinaikkan, render ulang penuh)
- Tebakan gag hati 7.8 ✔ · Petunjuk siram 9.9/10.6 ✔ · ZOOM OBJEK jendela frontal 11.6 ✔
- Eksperimen: build 13.9 ✔ · siram A 15.3 (blok emas tampak 14.5) ✔ · POV dalam lemari 16.4/16.7 ✔ · HARI 1/2/3 17.5–18.7 ✔ · Kwek buka lemari 19.5 (seq_buka) ✔ · banding B pucat vs A hijau 21.0 ✔
- Jawaban: close Luna 22.5 ✔ · hologram frontal 25.0 ✔ · two-shot + stiker CAHAYA 26.8 ✔
- Outro: Kwek bawa Kotak B & duduk berkacamata 28.5–29.1 (seq_bawa) ✔ · crane 29.9 ✔
- Antar-frame: seq_sedih (balik badan), seq_buka (pintu lemari + hop kaget), seq_tarik (tarik kotak), seq_bawa (angkat–taruh–lompat–duduk) — langkah sesuai perpindahan, gerakan mulai pada kata pemicu.
- Safe zone: caption y 940, label kiri-atas x 40, teks outro ≤ y 1000 — bebas strip kanan; teks "Coba di rumah" panjang 1 baris terpotong di tepi kanan pada 28.3+ (dibaca sampai "…satu di jendela, satu"); tag sama seperti EP2–5. Dicatat jujur.
- HIDUP: Kwek LED blink, napas idle semua tokoh, partikel debu di berkas cahaya, awan/jemuran/burung dunia bergerak ✔

## Kompromi jujur
- Suara: espeak-ng (profil per tokoh: Bima id+m3, Luna id+f2, Pak Blok id+m7, jingle id+f4) — bukan Edge/Google TTS (diblokir proxy), bukan rekaman manusia.
- Musik & SFX: sintesis sendiri (bukan rekaman CC0 eksternal).
- Caption "Coba di rumah" terpotong di kanan (lihat safe zone).
