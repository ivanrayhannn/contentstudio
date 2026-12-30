# KOTAK TANYA Studio — dari ide cerita sampai tayang di YouTube (Python/Flask + JS)

Satu aplikasi web dengan akun per pengguna untuk seluruh alur produksi video pendek KOTAK TANYA:

**ide cerita → storyline → storyboard → generate video (mesin 3D KOTAK TANYA) → edit suara & subtitle → publish YouTube.**

Video juga bisa datang dari luar (mis. MP4 buatan Claude): unggah ke proyek, lalu beri voice-over, subtitle, dan SFX di editor yang sama, lalu publish. Semua tersimpan di database (SQLite) per pengguna: proyek, versi storyline/storyboard, job, versi video, dan publikasi.

![Daftar proyek](screenshot-home.png)
![Editor](screenshot.png)

## Menjalankan
```bash
cd kotak-tanya
python3 -m venv studio/.venv && studio/.venv/bin/pip install -r studio/requirements.txt   # sekali
studio/.venv/bin/python studio/app.py        # http://127.0.0.1:5173 → daftar akun pertama (jadi admin)
```
Dependensi: Python 3.10+ (lihat `studio/requirements.txt`), `espeak-ng`, `ffmpeg`/`ffprobe`, Node 22 + `node_modules/three` + Playwright Chromium (render video). Port lain: `PORT=8080 …`.

Variabel lingkungan (semua opsional; **tidak ada kunci yang disimpan di repo**):

| Variabel | Fungsi |
| --- | --- |
| `KT_DATA` | folder data: `studio.db` + `ws/<proyek>/` (default `studio/data/`, di-ignore git) |
| `ANTHROPIC_API_KEY`, `STUDIO_MODEL` | mesin AI storyline/storyboard (Claude, default `claude-opus-5-6`). Tanpa kunci → mesin **template** deterministik (`STUDIO_AI=template`) yang tetap menghasilkan storyline & storyboard yang bisa disunting |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `STUDIO_PUBLIC_URL` | OAuth YouTube (client *Web application*, YouTube Data API v3 aktif; redirect URI `<STUDIO_PUBLIC_URL>/api/youtube/callback`). `STUDIO_YOUTUBE=fake` = pengunggah tiruan untuk uji |
| `ELEVENLABS_API_KEY` | kunci ElevenLabs global; kunci per pengguna diisi di tab *Suara* (tabel `user_secrets`) |
| `STUDIO_OPEN_SIGNUP=0` | tutup pendaftaran, termasuk akun pertama; buat admin lewat `studio/manage.py admin --email …` (dipakai di VPS) |
| `STUDIO_TRUST_PROXY=1` | wajib di belakang Caddy/nginx: alamat klien & HTTPS dibaca dari `X-Forwarded-*`. Jangan dipakai tanpa proxy |

Demo cepat dengan Episode 1 yang sudah ada: `KT_DATA=/tmp/kt studio/.venv/bin/python studio/demo.py` membuat akun `demo@kotaktanya.local` / `demo12345` dan proyek berisi ep01, lalu jalankan `app.py` dengan `KT_DATA` yang sama.

## Alur bisnis (halaman proyek `/p/<id>`)
1. **Ide** — judul, ide bebas, gaya bahasa, durasi target, platform. *Buat storyline*.
2. **Storyline** — tiga babak `hook → konflik → penutup` dengan durasi; bisa disunting, tiap simpan = versi baru (tabel `storylines` + `story_beats`). *Buat storyboard*.
3. **Storyboard** — adegan dengan **tempat** di dunia KOTAK TANYA (`meja`, `warung`, `halaman`, `kotak`), **shot** (`wide/medium/close`), **ekspresi** (`senyum/senang/kaget/serius`), durasi, deskripsi visual, dialog per tokoh (Bima, Luna, Pak Blok, Kwek, narator), teks stiker. Tabel `storyboards` + `scenes`.
4. **Buat video** (`studio/generate.py`) — job latar: dialog → TTS per baris (profil suara proyek), cue Kwek → SFX robot, tata waktu per adegan, lalu menulis `epNN/scene.js` dari `studio/engine/story-scene.js` (adegan generik: tokoh ditempatkan per tempat, kamera mengikuti pembicara, gestur, stiker, judul, logo) + `timeline.json`, render dengan `render.js`, mix dengan `mix.js`. Hasil tercatat di `videos` + `video_versions` (`silent`, `studio_mix`, `final`). ±0,4 s/frame, jadi 30 detik ≈ 6–7 menit.
5. **Edit** — editor suara & subtitle (di bawah) pada episode hasil generate **atau** video unggahan.
6. **Publish** — hubungkan akun YouTube (OAuth, token refresh di `youtube_accounts`), pilih versi video, judul/deskripsi/tag/privasi, langsung atau **terjadwal** (`publishAt`), unggah *resumable* di job latar; status di tabel `publications`.

**Buat video dengan Claude** (admin; `claude_run.py`, `routine/`): tombol di panel Ide dan Storyboard membuka sesi Claude Code lewat sebuah *routine*, memakai langganan Claude, tanpa kunci API berbayar. Dari **Ide**, Claude menulis storyline + storyboard baru lalu membuat videonya; dari **Storyboard**, ceritanya tetap dan deskripsi visual tiap adegan dianimasikan. Hasilnya episode biasa (`epNN/` + `extras.js` berisi properti & gerak khusus) yang bisa diedit di editor. Pasang sekali:
1. Buka https://claude.ai/code/routines, buat routine, pilih repo ini, tempel prompt dari *Panel admin → Claude*. Lepaskan konektor yang tidak dipakai.
2. Environment routine: Network access **Limited**, tambahkan domain studio ke Allowed domains, biarkan package managers diizinkan.
3. Tambahkan trigger **API**, salin Fire URL dan tokennya ke *Panel admin → Claude*, lalu **Tes sambungan**.

Token routine disimpan di database studio dan tidak pernah dikirim balik ke browser. Tiap permintaan membawa token sekali pakai yang hanya berlaku untuk satu job dan mati begitu job selesai, dibatalkan, atau 3 jam tanpa kabar. Bila kuota atau batas per jam habis, tombol memberi tahu; job tidak diulang otomatis. `STUDIO_CLAUDE=fake` = tiruan untuk uji.

**Menu Job** (`/jobs`, `jobs.py` + `jobs_api.py`): semua pekerjaan latar milik pengguna dengan persen, baris log terakhir, dan riwayat. **Jeda** membekukan render di tempat dan memberi giliran ke job berikutnya; **Lanjutkan** meneruskan dari frame yang sama begitu jalurnya kosong; **Batalkan** mematikan prosesnya tanpa merusak video yang sudah jadi; **Hapus** hanya membuang catatan job yang sudah berakhir. Unggahan dan langkah AI berhenti di antara potongan kerja, jadi jedanya bisa terlambat beberapa detik. Video dari Claude dikerjakan di sesi Claude: bisa dibatalkan, tidak bisa dijeda. Job yang dijeda hilang bila server dimulai ulang, karena itu pembaruan otomatis VPS menunggu sampai tidak ada job aktif.

**Video dari luar (Claude, dll.)**: kotak *Unggah MP4* di halaman proyek → disimpan sebagai versi `upload`, dan otomatis dibuat episode berlatar video (`studio/engine/video-scene.js`: frame diambil dari `source.webm`, audio asli jadi lapisan musik) sehingga bisa diberi VO/subtitle/SFX dan dirender ulang seperti episode 3D.

**Keamanan login**: maksimal 5 percobaan password per email + alamat IP dan 30 per IP dalam 15 menit (429 + `Retry-After`), 10 pendaftaran per IP per jam; ganti password memutus sesi di perangkat lain; `?next=` hanya menuju halaman studio; cookie `Secure` di HTTPS. Hitungan disimpan di memori, jadi kembali nol saat server restart.

**Panel admin** (`/admin`, tautan *Panel admin* di menu akun; hanya `is_admin`): daftar semua akun dengan jumlah proyek/video/publikasi, sesi aktif, login terakhir; buat akun, ubah nama/peran, reset password (sesi lain user itu diputus), nonaktifkan/aktifkan (nonaktif = tidak bisa masuk, sesi diputus, data tetap), putus semua sesi, hapus akun beserta proyek dan ruang kerjanya; saklar **pendaftaran terbuka** (tabel `app_settings`, menimpa `STUDIO_OPEN_SIGNUP`). Admin terakhir tidak bisa dicabut/dinonaktifkan/dihapus, dan admin tidak bisa menghapus dirinya sendiri. API di `/api/admin/users…` dan `/api/admin/settings` (`studio/admin.py`).

**Akun & sesi**: email + password (`werkzeug` hash), cookie `kt_sid` (tabel `sessions`, 30 hari), setiap proyek punya folder kerja sendiri `KT_DATA/ws/<proyek>/` (salinan `audio/`, `render.js`, `mix.js`; `lib/`, `assets/`, `node_modules/` di-symlink). Pengguna hanya melihat proyeknya sendiri; pengguna pertama = admin.

**Struktur kode** (`studio/`): `db.py` model & tabel · `auth.py` · `admin.py` · `claude_run.py` (routine Claude Code) + `routine/` (panduan & alat sesi) · `story.py` proyek/storyline/storyboard · `ai.py` Claude/template · `generate.py` + `engine/` · `editor.py` (API editor di bawah `/api/p/<proyek>/…`, berkas di `/p/<proyek>/…`) · `videos.py` · `publish.py` · `jobs.py` antrean (lane cpu=1, io=3), jeda/batal · `jobs_api.py` menu Job · `workspace.py` · `tts.py` · `episodes_io.py` · `demo.py` · `manage.py` perintah server · `build_static.py`.

Halaman proyek menampilkan **satu langkah pada satu waktu**; tab langkah di atas juga menjadi alamatnya (`/p/<id>#storyboard`).

**Desain**: token, komponen, dan alasannya ada di [`docs/desain.md`](docs/desain.md). Gaya baru memakai token yang sudah ada; `tests/design_test.py` menolak nilai di luar skala.

## Editor suara & subtitle (`/p/<id>/edit`)
Mengubah **baris suara (VO)** dan **subtitle per kata** sebuah episode tanpa menyentuh kode, lalu mix ulang audio dalam hitungan detik, atau render ulang penuh. Pratinjau subtitle memakai `lib/overlay.js` dan pratinjau mulut memakai `lib/avatar.js` — kode yang sama dengan render, jadi yang terlihat di studio = hasil render.

## Alur kerja
1. **Pilih episode** — tombol `EP 01 · judul` di header membuka daftar episode (`epNN/` yang punya `timeline.json`) dengan jumlah baris, durasi, pembicara, dan status render (belum dirender / belum ada audio / video dengan audio / final). Episode terpilih tersimpan di URL (`#ep02`). Pindah episode dengan perubahan belum disimpan akan ditanya dulu.
2. **Pilih baris** — klik blok di timeline atau baris di tab *Naskah*.
3. **Timeline** — setiap blok memperlihatkan **waveform** audionya dan **pita level mulut** (0/1/2 per frame, algoritma sama dengan `audio/envelopes.js`).
   - **Seret blok** → geser waktu mulai (snap 0,05 s).
   - **Seret ujung kanan** → ubah durasi: audio di-*stretch* dengan `ffmpeg atempo` (nada tetap, 0,5–2×) dari salinan asli, jadi stretch berulang tidak menumpuk artefak. **Seret ujung kiri** → mulai bergeser, akhir tetap. Faktor tempo tampil di tabel (`×1.30`) dan bisa dikembalikan lewat tombol *Kembalikan* di panel kanan.
   - Zoom `− +` / *pas*; klik area kosong memindahkan playhead.
4. **Undo / redo** — tombol ↶ ↷ di header, `Ctrl+Z` / `Ctrl+Shift+Z` (atau `Ctrl+Y`). Mencakup teks, subtitle, waktu, geser/stretch blok, batas kata, SFX, override suara, tambah/hapus baris. Pengetikan beruntun digabung jadi satu langkah. (Regenerasi TTS dan unggah rekaman menimpa file audio, jadi tidak masuk undo.)
5. **Panel kanan**:
   - **Waveform baris** besar dengan segmen per kata, pita level mulut, dan playhead. Klik = pindah playhead ke posisi itu; **klik ganda** = mode waktu kata manual; pada mode manual **garis batas kata bisa diseret** langsung di waveform (tabel katanya ikut berubah); sama dengan sakelar *Atur waktu tiap kata*.
   - *Teks suara* (dibaca TTS) dan *Teks subtitle* (opsional, kalau ingin subtitle berbeda dari ucapan).
   - *Suara khusus untuk baris ini*: pilih **mesin** (espeak / Edge / ElevenLabs / rekaman) dan parameternya khusus baris ini. Tanpa override, profil pembicara di tab *Suara* yang dipakai.
   - **Coba dulu** mendengar tanpa menyimpan → **Buat ulang suara** menulis ulang `audio/vo/<id>.wav` memakai mesin dari profil/override.
   - **Unggah** (WAV/MP3/M4A) menggantikan TTS baris itu — otomatis di-trim, loudnorm −16 LUFS, 48 kHz mono.
6. **Pratinjau mulut** (di bawah pemutar) — wajah Bima, Luna, Pak Blok digambar dengan `drawFace` dari `lib/avatar.js`; mulut membuka mengikuti level audio baris pada waktu playhead (yang sedang bicara disorot). Ekspresi bisa dipilih untuk pratinjau. Ini memperlihatkan lip-sync yang akan dirender **tanpa** menunggu render 3D.
7. **Simpan** (`Ctrl+S`) → menulis `epXX/timeline.json` (cadangan otomatis di `epXX/backups/`).
8. **Pasang audio ke video** (menu ⋯) (±5 detik) → envelope lip-sync + mix 60 layer + mux ke render terakhir → `epXX_studio_mix.mp4`. Pemutar langsung memuat hasilnya.
9. **Render pratinjau** (menu ⋯) (±3 menit, sekali saja) → video **tanpa subtitle**; setelah itu subtitle digambar langsung di browser (WYSIWYG) tanpa render ulang.
10. **Render final** → render penuh + mix, menimpa MP4 final episode.
11. **Unduh subtitle (SRT)** (menu ⋯) → ekspor subtitle (teks subtitle, tanpa jingle) untuk closed caption YouTube.

Pintasan (juga di tombol *Pintasan*): `Spasi` putar/jeda · `← →` geser 1 frame (`Shift` = 1 s) · `Del` hapus baris terpilih · `Esc` batal pilih.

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
| `recording` | pembicara memakai rekaman manusia — tidak ada sintesis | file dari *Unggah* / tab *Rekaman* |

- Tab **Suara**: per pembicara pilih mesin + parameternya (parameter semua mesin disimpan di `voices.json`, jadi berpindah mesin tidak menghapus setelan mesin lain). Mesin yang belum bisa dipakai ditandai di daftar pilihannya. **Contoh** memutar kalimat uji dengan profil itu.
- **Kunci API** ElevenLabs diisi di kotak *Kunci API* → disimpan per pengguna di tabel `user_secrets` (atau global lewat variabel lingkungan `ELEVENLABS_API_KEY`). Kunci **tidak pernah** dikirim balik ke browser dan tidak boleh masuk repo.
- Di sesi cloud tanpa akses jaringan ke Bing/ElevenLabs, mesin itu akan gagal dengan pesan jelas di toast; pakai espeak atau rekaman.
- Format `voices.json`: `{ "bima": { "label", "provider": "espeak", "espeak": {...}, "edge": {...}, "elevenlabs": {...} } }`. File lama yang datar (`{voice,pitch,speed,...}`) tetap terbaca sebagai espeak.

### Rekaman batch (tab **Rekaman**)
1. Unduh **naskah** `.txt`/`.csv` (satu baris per VO, lengkap dengan nama file yang diharapkan).
2. Rekam tiap baris sebagai file terpisah bernama `<id>.wav` (mp3/m4a/ogg/flac juga boleh). Nama longgar juga dikenali: `03.wav` → `03_bima_hantu`, `05 luna coba.wav` → `05_luna_coba`.
3. Tarik file-file (atau satu `.zip`) ke kotak unggah. Setiap yang cocok dinormalkan dan menggantikan VO baris itu; baris ditandai *Rekaman* di naskah dan garis putus-putus di timeline. Yang tidak cocok dilaporkan.

## Uji otomatis
```bash
studio/tests/run.sh          # KEEP=1 simpan folder sementara; FULL=1 tambah uji ujung-ke-ujung dengan render sungguhan (±4 menit)
```
Semua berjalan di folder data sementara (DB + workspace), proyek asli tidak tersentuh:
- `tests/backend_test.py` (FULL=1 / langsung): daftar → login → proyek → storyline → storyboard → **generate video** (render pendek) → unggah MP4 jadi episode video → VO narator → publish tiruan (langsung & terjadwal) → panel admin (buat/nonaktif/reset/hapus akun, tutup pendaftaran) → hapus proyek. 48 pemeriksaan.
- `tests/ui.test.mjs`: editor, 65 pemeriksaan (muat episode & waveform, pemilih episode, undo/redo, geser & stretch, batas kata, pratinjau mulut, provider TTS & kunci per user, override, rekaman batch, tambah/hapus/simpan, SRT, mix, ekspor → impor → episode baru → hapus → impor kembali).
- `tests/pages.test.mjs`: login/daftar, daftar proyek, halaman proyek (ide → storyline → storyboard → unggah MP4 → editor → publish tiruan), isolasi antar pengguna, panel admin. 39 pemeriksaan.
- `tests/jobs_test.py`: menu Job (jeda, lanjut, batal, hapus, izin), 22 pemeriksaan; `--render` (ikut FULL=1) mengulanginya pada render sungguhan, 9 pemeriksaan.
- `tests/design_test.py`: sistem desain. Jarak, huruf, radius, bayangan, dan warna hanya dari token; kontras teks; ikon; nama tombol. 14 pemeriksaan.
- `tests/security_test.py`: pembatas login, cookie, OAuth, `manage.py`. 19 pemeriksaan.
- `tests/static.test.mjs`: situs statis, 11 pemeriksaan.

## Endpoint
Akun: `POST /api/auth/register|login|logout`, `GET /api/auth/me`. Proyek: `GET/POST /api/projects`, `GET/PATCH/DELETE /api/projects/<id>`, `GET /api/projects/<id>/full`. Alur cerita: `POST /api/p/<id>/storyline/generate`, `PUT /api/p/<id>/storyline`, `POST /api/p/<id>/storyboard/generate`, `PUT /api/p/<id>/storyboard`, `POST /api/p/<id>/generate`, `GET /api/jobs[?count=1]`, `GET/DELETE /api/jobs/<job>`, `POST /api/jobs/<job>/pause|resume|cancel`, `DELETE /api/jobs` (hapus riwayat). Video: `GET /api/p/<id>/videos`, `POST /api/p/<id>/videos/upload`, `GET /p/<id>/file/<versi>`. YouTube: `GET /api/youtube/status|connect|callback`, `POST /api/youtube/disconnect`, `POST /api/p/<id>/publish`, `GET /api/p/<id>/publications`.

Editor (semua di bawah `/api/p/<id>`):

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
- Aplikasi Next.js *Studio Cerita* yang dulu ada di akar repo sudah dihapus; alurnya digantikan studio ini.
