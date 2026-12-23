# KOTAK TANYA Studio — editor suara & subtitle (web, Python/Flask)

Editor berbasis web untuk mengubah **baris suara (VO)** dan **subtitle per kata** sebuah episode tanpa menyentuh kode, lalu mix ulang audio dalam hitungan detik, atau render ulang penuh. Pratinjau subtitle memakai `lib/overlay.js` dan pratinjau mulut memakai `lib/avatar.js` — kode yang sama dengan render, jadi yang terlihat di studio = hasil render.

![Studio](screenshot.png)

## Menjalankan
```bash
cd kotak-tanya
python3 -m venv studio/.venv && studio/.venv/bin/pip install flask edge-tts   # sekali
studio/.venv/bin/python studio/app.py        # http://127.0.0.1:5173
```
Dependensi: Python 3.10+ (`flask`; `edge-tts` opsional), `espeak-ng`, `ffmpeg`/`ffprobe`, Node 22 + `node_modules/three` + Playwright Chromium (untuk tombol Render).
Port lain: `PORT=8080 studio/.venv/bin/python studio/app.py`.

Variabel lingkungan opsional: `KT_ROOT` (root proyek lain, dipakai uji), `KT_UPLOADS`, `KT_VOICES`, `KT_SECRETS`, `ELEVENLABS_API_KEY`.

## Alur kerja
1. **Pilih episode** — tombol `EP 01 · judul` di header membuka daftar episode (`epNN/` yang punya `timeline.json`) dengan jumlah baris, durasi, pembicara, dan status render (render diam / pratinjau bersih / mix / final). Episode terpilih tersimpan di URL (`#ep02`). Pindah episode dengan perubahan belum disimpan akan ditanya dulu.
2. **Pilih baris** — klik blok di timeline atau baris di tabel *Baris suara*.
3. **Timeline** — setiap blok memperlihatkan **waveform** audionya dan **pita level mulut** (0/1/2 per frame, algoritma sama dengan `audio/envelopes.js`).
   - **Seret blok** → geser waktu mulai (snap 0,05 s).
   - **Seret ujung kanan** → ubah durasi: audio di-*stretch* dengan `ffmpeg atempo` (nada tetap, 0,5–2×) dari salinan asli, jadi stretch berulang tidak menumpuk artefak. **Seret ujung kiri** → mulai bergeser, akhir tetap. Faktor tempo tampil di tabel (`×1.30`) dan bisa dikembalikan lewat tombol *kembalikan* di panel kanan.
   - Zoom `− +` / *pas*; klik area kosong memindahkan playhead.
4. **Undo / redo** — tombol ↶ ↷ di header, `Ctrl+Z` / `Ctrl+Shift+Z` (atau `Ctrl+Y`). Mencakup teks, subtitle, waktu, geser/stretch blok, batas kata, SFX, override suara, tambah/hapus baris. Pengetikan beruntun digabung jadi satu langkah. (Regenerasi TTS dan unggah rekaman menimpa file audio, jadi tidak masuk undo.)
5. **Panel kanan**:
   - **Waveform baris** besar dengan segmen per kata, pita level mulut, dan playhead. Klik = pindah playhead ke posisi itu; **klik ganda** = mode waktu kata manual; pada mode manual **garis batas kata bisa diseret** langsung di waveform (tabel *Waktu per kata* ikut berubah).
   - *Teks suara* (dibaca TTS) dan *Teks subtitle* (opsional, kalau ingin subtitle berbeda dari ucapan).
   - *Override suara* per baris: pilih **mesin** (espeak / Edge / ElevenLabs / rekaman) dan parameternya khusus baris ini. Tanpa override, profil pembicara di tab *Profil suara* yang dipakai.
   - **👂 Coba TTS** mendengar tanpa menyimpan → **♻ Regenerasi TTS** menulis ulang `audio/vo/<id>.wav` memakai mesin dari profil/override.
   - **📁 Unggah rekaman** (WAV/MP3/M4A) menggantikan TTS baris itu — otomatis di-trim, loudnorm −16 LUFS, 48 kHz mono.
6. **Pratinjau mulut** (di bawah pemutar) — wajah Bima, Luna, Pak Blok digambar dengan `drawFace` dari `lib/avatar.js`; mulut membuka mengikuti level audio baris pada waktu playhead (yang sedang bicara disorot). Ekspresi bisa dipilih untuk pratinjau. Ini memperlihatkan lip-sync yang akan dirender **tanpa** menunggu render 3D.
7. **💾 Simpan** (`Ctrl+S`) → menulis `epXX/timeline.json` (cadangan otomatis di `epXX/backups/`).
8. **🎚️ Mix ulang audio** (±5 detik) → envelope lip-sync + mix 60 layer + mux ke render terakhir → `epXX_studio_mix.mp4`. Pemutar langsung memuat hasilnya.
9. **🎬 Render pratinjau bersih** (±3 menit, sekali saja) → video **tanpa subtitle**; setelah itu subtitle digambar langsung di browser (WYSIWYG) tanpa render ulang.
10. **🚀 Render final** → render penuh + mix, menimpa MP4 final episode.
11. **⬇ SRT** → ekspor subtitle (teks subtitle, tanpa jingle) untuk closed caption YouTube.

Pintasan: `Spasi` putar/jeda · `← →` geser 1 frame (`Shift` = 1 s) · `Del` hapus baris terpilih · `Esc` batal pilih.

Tab **SFX**: ubah waktu/jenis/gain efek suara, tambah di posisi playhead, hapus. Tab **Log**: keluaran mix/render.

## Demo statis di GitHub Pages — `studio/build_static.py`
Studio bisa dibekukan menjadi situs statis (tanpa Flask) untuk dilihat siapa saja: **https://ivanrayhannn.github.io/contentstudio/**

- `studio/.venv/bin/python studio/build_static.py [--out site] [--no-renders]` → folder `site/`: UI studio, pustaka (`lib/`, three.js), font, dan data episode yang ada sebagai berkas statis (`api/ep/ep01.json`, analisis gelombang tiap VO, SRT/naskah, paket zip episode, VO, SFX, video hasil render). Semua jalur relatif, jadi aman di sub-jalur `/contentstudio/`.
- Di browser `static/net.js` mendeteksi `window.STUDIO_STATIC`: GET `/api/...` dibaca dari `.json`, sedangkan aksi tulis (TTS, stretch, simpan, mix, render, impor) ditolak dengan toast "butuh server studio". Memilih baris, undo/redo, menggeser blok, mengedit teks/subtitle, pratinjau subtitle & mulut tetap jalan.
- `.github/workflows/pages.yml` membangun situs ini di GitHub Actions tiap push ke branch default yang menyentuh `kotak-tanya/` (render Episode 1 ±5 menit, lalu `build_static.py`, lalu *deploy-pages*). Bila render gagal, situs tetap terbit tanpa video. Sumber Pages harus **GitHub Actions** (Settings → Pages); workflow mencoba mengaktifkannya sendiri.
- `studio/tests/run.sh` juga menguji situs statis (11 pemeriksaan) lewat `python -m http.server` di sub-jalur.

## Impor / ekspor episode — `studio/episodes_io.py`
Studio berdiri sendiri: tanpa episode pun bisa dibuka (tampilan awal menawarkan **Impor** atau **Episode baru**). Episode yang dibuat di tempat lain (mis. branch produksi) dibawa masuk tanpa perlu menggabungkan git.

- **Ekspor** (menu episode → ⬇ zip, atau `GET /api/episodes/<ep>/export?lib=1&renders=0`) → zip berisi `epNN/` (tanpa backups/qc/seq/mp4), `audio/vo/<id>.wav` semua baris, `audio/sfx/<id>.wav` yang dipakai, pustaka bersama (`lib/*.js`, `render.js`, `mix.js`, `audio/envelopes.js`, `audio/synth.js`), dan `manifest.json`.
- **Impor** (menu episode → ⬆ Impor, atau tampilan awal): tarik **zip paket**, **zip seluruh proyek** (banyak episode sekaligus), atau **folder episode**. Jalur dikenali mulai segmen `epNN/`, `audio/`, `lib/` — jadi zip `kotak-tanya/ep05/...` maupun `ep05/...` sama-sama bisa.
  1. Unggahan masuk *staging* (`studio/uploads/import-<token>/`), belum menyentuh proyek.
  2. **Pratinjau**: episode yang ditemukan (judul, baris, VO ada di paket / dipakai dari proyek / hilang, SFX baru), konflik nomor (**timpa** atau **impor sebagai nomor baru**), dan pustaka bersama yang berbeda dari proyek (centang untuk mengganti; salinan lama disimpan sebagai `*.sebelum-impor`).
  3. **Impor**: folder episode disalin, VO ditulis ke `audio/vo/`, SFX ditambahkan hanya bila belum ada (SFX yang sudah ada tidak ditimpa karena dipakai episode lain). Opsi *Buat TTS untuk VO yang hilang* mengisi baris yang audionya tidak ada di paket dengan profil pembicara.
  - **Nomor baru**: rujukan `/epNN/` di `index.html`/`scene.js`/dokumen diganti, id VO berawalan `epNN_` diganti `epMM_` (id tanpa awalan diberi awalan) beserta nama filenya, supaya tidak bentrok dengan episode lain.
- **Episode baru** (＋): nomor bebas berikutnya, judul, durasi, dan template `scene.js` + `index.html` dari episode yang ada (rujukan folder diganti) supaya langsung bisa dirender; timeline mulai kosong dengan musik bawaan.
- **Hapus** (🗑): menghapus folder `epNN/`; ditanya apakah VO di `audio/vo/` yang tidak dipakai episode lain ikut dihapus.
- Endpoint: `POST /api/episodes/import/stage` (multipart `files`, nama file = jalur relatif) → `{token, episodes, shared, next_free}`; `POST /api/episodes/import` `{token, episodes:[{ep,target,overwrite}], shared:[path], tts_missing}`; `POST /api/episodes/new`; `DELETE /api/episodes/<ep>?with_audio=1`; `GET /api/episodes/next-free`.

## Mesin suara (TTS) — `studio/tts.py`
Satu adaptor dengan beberapa provider; semua lewat pipeline normalisasi yang sama (trim hening → loudnorm → 48 kHz mono), jadi mix/render tidak peduli mesin mana yang dipakai.

| Provider | Keterangan | Butuh |
| --- | --- | --- |
| `espeak` | espeak-ng lokal, cepat, robotik (bawaan) | `espeak-ng` |
| `edge` | Microsoft Edge neural TTS (suara `id-ID-ArdiNeural`, `id-ID-GadisNeural`), gratis | `pip install edge-tts`, akses ke `speech.platform.bing.com` |
| `elevenlabs` | ElevenLabs API (`eleven_multilingual_v2`), kualitas tinggi | kunci API, akses ke `api.elevenlabs.io` |
| `recording` | pembicara memakai rekaman manusia — tidak ada sintesis | file dari *Unggah rekaman* / *Rekaman batch* |

- Tab **Profil suara**: per pembicara pilih mesin + parameternya (parameter semua mesin disimpan di `voices.json`, jadi berpindah mesin tidak menghapus setelan mesin lain). Status mesin (● tersedia / ○ tidak) tampil di atas. **👂 contoh** memutar kalimat uji dengan profil itu.
- **Kunci API** ElevenLabs diisi di kotak *Kunci API* → disimpan ke `studio/.secrets.json` (di-ignore git, `chmod 600`) atau lewat variabel lingkungan `ELEVENLABS_API_KEY`. Kunci **tidak pernah** dikirim balik ke browser dan tidak boleh masuk repo.
- Di sesi cloud tanpa akses jaringan ke Bing/ElevenLabs, mesin itu akan gagal dengan pesan jelas di toast; pakai espeak atau rekaman.
- Format `voices.json`: `{ "bima": { "label", "provider": "espeak", "espeak": {...}, "edge": {...}, "elevenlabs": {...} } }`. File lama yang datar (`{voice,pitch,speed,...}`) tetap terbaca sebagai espeak.

### Rekaman batch (tab **Rekaman batch**)
1. Unduh **naskah** `.txt`/`.csv` (satu baris per VO, lengkap dengan nama file yang diharapkan).
2. Rekam tiap baris sebagai file terpisah bernama `<id>.wav` (mp3/m4a/ogg/flac juga boleh). Nama longgar juga dikenali: `03.wav` → `03_bima_hantu`, `05 luna coba.wav` → `05_luna_coba`.
3. Tarik file-file (atau satu `.zip`) ke kotak unggah. Setiap yang cocok dinormalkan dan menggantikan VO baris itu; baris ditandai `🎙 rekaman` di tabel dan garis putus-putus di timeline. Yang tidak cocok dilaporkan.

## Uji otomatis (Playwright, headless)
```bash
studio/tests/run.sh          # KEEP=1 untuk menyimpan folder sementara + server.log
```
Skrip menyalin proyek ke folder sementara (episode, audio, `voices.json`; `lib/assets/node_modules` di-symlink), menjalankan server di port 5199, lalu `studio/tests/ui.test.mjs` mengecek 65 hal (+11 untuk situs statis): muat episode & waveform, pemilih episode, undo/redo, geser & stretch blok, batas kata di waveform, pratinjau mulut, provider TTS & kunci, override per baris, rekaman batch, tambah/hapus/simpan, SRT, mix, ekspor → impor (nomor baru) → episode baru → hapus → tampilan awal → impor kembali. Timeline/audio asli tidak tersentuh. Screenshot terakhir ditulis ke `studio/screenshot.png`.

## Endpoint
| Method & path | Fungsi |
| --- | --- |
| `GET /api/episodes` | daftar episode + judul, jumlah baris, status render |
| `GET /api/ep/<ep>` · `PUT /api/ep/<ep>/timeline` | muat / simpan timeline (field sementara `dur`, `stretch=1`, `voice` kosong dibuang) |
| `GET /api/vo/<id>/analysis` | peaks waveform (100/detik) + level mulut per frame (sama dengan `envelopes.js`) |
| `POST /api/ep/<ep>/vo/<id>/stretch` `{tempo}` atau `{dur}` | ubah durasi audio (atempo dari salinan asli di `studio/uploads/originals/`) |
| `POST /api/ep/<ep>/vo/<id>/tts` · `/upload` · `POST /api/ep/<ep>/vo` · `DELETE …/vo/<id>` | regenerasi / unggah / tambah / hapus baris |
| `POST /api/ep/<ep>/vo/batch` (multipart `files`, boleh `.zip`) | rekaman batch |
| `GET /api/ep/<ep>/script.txt|csv` · `GET /api/ep/<ep>/srt` | naskah rekaman · subtitle |
| `GET /api/tts/providers` · `POST /api/tts/preview` · `POST /api/tts/secret` | status mesin & daftar suara · coba TTS · simpan kunci |
| `GET/PUT /api/voices` | profil suara |
| `POST /api/ep/<ep>/mix` · `POST /api/ep/<ep>/render?kind=clean|final` · `GET /api/job/<id>` | mix / render / status job |

## Catatan
- Pratinjau lip-sync di **video** mengikuti audio baru hanya setelah render ulang (mulut dirender 3D); pratinjau mulut di studio sudah memakai audio terbaru, dan mix ulang cukup untuk mengecek timing suara/subtitle.
- File VO dipakai bersama di `audio/vo/`; beri awalan episode pada id baris baru (studio sudah melakukannya: `ep02_luna_xxxx`).
- Episode cukup punya `epNN/timeline.json` (+ `scene.js`/`index.html` untuk render); judul diambil dari `timeline.title` atau kutipan di heading `DELIVERY.md` / `SCENE-TABLE.md`.
- Tautan dari aplikasi Next.js (Studio Cerita): isi `KOTAK_TANYA_STUDIO_URL` di `.env` → muncul di sidebar sebagai *Video Studio · Kotak Tanya*.
