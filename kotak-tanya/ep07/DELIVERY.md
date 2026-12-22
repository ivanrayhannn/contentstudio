# KOTAK TANYA — Episode 7 "Suara Bima Menggema di Gua" — DELIVERY

**File:** `KOTAK-TANYA-EP07-Suara-Bima-Menggema-di-Gua.mp4` — 720×1280, 30 fps, H.264 + AAC, 30.00 s, ±10.1 MB (ffprobe).
**Kata kunci:** MEMANTUL (label Kotak B 16.8 s · caption 24.2 s · hologram 22.6–27.4 s · stiker 26.3 s → ≥3×).
**Easter egg:** blok emas 14.0–15.0 s di atas batu depan gua (kanan frame Kotak A; sudut berbeda dari EP6).

## Struktur 6 blok
| Blok | Waktu | Isi |
|---|---|---|
| HOOK | 0–3 | Judul "GUANYA BISA NGOMONG?!" dari frame 1; dari dalam gua: Bima teriak "HALOO!" (cincin oranye masuk gua) → gema "halo… halo… halo…" (cincin cyan balik); Kwek sembunyi di belakang Luna |
| STINGER | 3–6 | Logo + jingle |
| TEBAKAN | 6–9.2 | Bima: "Ada BIMA LAIN di dalam gua yang suka meniru!" — barisan 4 Bima kotak meniru, buyar |
| PETUNJUK | 9.2–11.85 | Pak Blok tangan ke telinga, tepuk tangan → gelombang masuk gua: "Suaranya PERGI ke mana?" + ZOOM OBJEK dinding belakang |
| EKSPERIMEN | 13.1–21.9 | Kotak A: Kwek di sawah terbuka → cincin menyebar, tak kembali. Kotak B: menghadap dinding batu → cincin MEMANTUL balik; kwek makin cepat, gema menumpuk, Kwek pusing |
| JAWABAN | 21.9–27.4 | Luna + hologram "SUARA PERGI → DINDING → BALIK (GEMA)"; stiker MEMANTUL |
| OUTRO | 27.5–30 | Kwek "kwek" ke gua, 4 gema balik, menghitung 1-2-3-4?! bingung; "Coba di rumah" + teaser EP8; crane out |

## Gate (internal, full-auto)
- Gate 1: brief EP7 dari .md dipenuhi (hook, tebakan, Kotak A/B, diagram, jawaban, outro, coba di rumah, teaser).
- Gate 2: `ASSET-CHECKLIST.md` — semua ADA (gua, sawah, papan, cincin suara, klon Bima, hologram, VO + gema, SFX kwek_echo baru).
- Gate 3: `SCENE-TABLE.md` (13 beat; Gerakan Tokoh + Kata Pemicu; kamera angle·lens·light + emosi; HIDUP; SFX); stills 5 ronde (ep07a–e) sebelum render.
- Gate 4: VO espeak-ng terukur (audio/vo-ep07.sh), musik bed + jingle sintesis, 64 cue SFX sintesis sendiri.
- Gate 5: QC dari MP4 final (`qc/`): lihat di bawah.

## QC dari MP4 final (bukti timestamp)
- Frame-1: f0.03 — judul + Bima di mulut gua dari dalam gua gelap ✔ · seq_teriak 0.3→2.1: corong tangan, cincin oranye masuk, cincin cyan balik, Bima condong ✔
- Tebakan 6.5/7.8 barisan Bima ✔ · Petunjuk 9.9 tangan ke telinga, 11.0–11.3 cincin tepuk ke dinding ✔ · Luna close 12.4 ✔
- Kotak A 14.5 cincin menyebar di sawah ✔ · Kotak B seq_gema 16.2→17.0 cincin ke dinding & balik ✔ · 18.3 Kwek senang di depan dinding ✔ · seq_pusing 19.3→20.7 Kwek goyang + Bima menunjuk pada "BALIK" ✔
- Jawaban 22.5 ✔ · hologram frontal 25.0 ✔ · two-shot + stiker 26.8 ✔
- Outro 28.0 cincin balik di mulut gua ✔ · seq_hitung 27.8→29.05 stiker 1-2-3-4?! + LED ?! ✔ · crane 29.9 ✔
- Re-render: teks "Coba di rumah" render pertama terpotong kanan → dipendekkan, render ulang penuh; f29.5 final: 1 baris utuh ✔
- Safe zone: caption y 940, label kiri-atas, outro ≤ y 1000, stiker angka y 330 — bebas strip kanan ✔
- HIDUP: napas/kedip semua tokoh, LED Kwek, cincin, awan, jemuran, burung ✔

## Kompromi jujur
- Suara: espeak-ng (profil per tokoh) + gema dibuat dari lowpass/volume baris Bima — bukan TTS neural, bukan rekaman manusia.
- Musik & SFX sintesis sendiri.
- Gua = balok batu abu polos (gaya blok), tanpa tekstur — sesuai standar Roblox Padat.
