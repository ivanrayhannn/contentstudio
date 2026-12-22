# KOTAK TANYA Studio — editor suara & subtitle (web, Python/Flask)

Editor berbasis web untuk mengubah **baris suara (VO)** dan **subtitle per kata** sebuah episode tanpa menyentuh kode, lalu mix ulang audio dalam hitungan detik, atau render ulang penuh.

## Menjalankan
```bash
cd kotak-tanya
studio/.venv/bin/python studio/app.py        # http://127.0.0.1:5173
```
Dependensi: Python 3.10+ dengan `flask` (sudah terpasang di `studio/.venv`), `espeak-ng`, `ffmpeg`/`ffprobe`, Node 22 + `node_modules/three` + Playwright Chromium (untuk tombol Render).
Port lain: `PORT=8080 studio/.venv/bin/python studio/app.py`.

## Alur kerja
1. **Pilih baris** — klik blok di timeline atau baris di tabel *Baris suara*.
2. **Edit** di panel kanan:
   - *Teks suara* (yang dibaca TTS) dan *Teks subtitle* (opsional, kalau ingin subtitle berbeda dari ucapan).
   - *Mulai (detik)* — atau **seret blok** di timeline (snap 0,05 s).
   - *Override suara* per baris (varian espeak `id+m3`, `id+f2`, …, pitch, kecepatan, jeda). Tanpa override, profil pembicara di tab *Profil suara* yang dipakai.
   - **👂 Coba TTS** mendengar tanpa menyimpan → **♻ Regenerasi TTS** menulis ulang `audio/vo/<id>.wav`.
   - **📁 Unggah rekaman** (WAV/MP3/M4A) menggantikan TTS baris itu — otomatis di-trim, loudnorm −16 LUFS, 48 kHz mono. Ini jalur untuk suara asli/neural dari luar.
   - *Waktu per kata* — centang **manual** untuk menggeser kapan tiap kata di-highlight (default dibagi otomatis menurut panjang kata, sama persis dengan render).
3. **💾 Simpan** → menulis `epXX/timeline.json` (cadangan otomatis di `epXX/backups/`).
4. **🎚️ Mix ulang audio** (±5 detik) → envelope lip-sync + mix 60 layer + mux ke render terakhir → `epXX_studio_mix.mp4`. Pemutar langsung memuat hasilnya.
5. **🎬 Render pratinjau bersih** (±3 menit, sekali saja) → video **tanpa subtitle**; setelah itu subtitle digambar langsung di browser memakai `lib/overlay.js` yang sama dengan render, jadi setiap perubahan teks/waktu kata terlihat seketika (WYSIWYG) tanpa render ulang.
6. **🚀 Render final** → render penuh + mix, menimpa MP4 final episode.
7. **⬇ SRT** → ekspor subtitle (teks subtitle, tanpa jingle) untuk upload ke YouTube sebagai closed caption.

Tab **SFX**: ubah waktu/jenis/gain efek suara, tambah di posisi playhead, hapus. Tab **Log**: keluaran mix/render.

## Catatan
- Pratinjau lip-sync mulut mengikuti audio baru hanya setelah render ulang (mulut dirender 3D); mix ulang sudah cukup untuk mengecek timing suara/subtitle.
- Mengganti mesin TTS (mis. Edge TTS / ElevenLabs) cukup di `app.py` fungsi `synth_espeak` — antarmuka dan pipeline lain tidak berubah. Unggah rekaman sudah bisa dipakai sekarang untuk suara neural dari luar.
- File VO dipakai bersama di `audio/vo/`; beri awalan episode pada id baris baru (studio sudah melakukannya: `ep02_luna_xxxx`).
