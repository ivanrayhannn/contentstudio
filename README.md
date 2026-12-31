# KOTAK TANYA Studio

Satu aplikasi web dari ide sampai tayang:
**ide cerita → storyline → storyboard → generate video 3D → edit suara & subtitle → publish YouTube**, dengan akun per pengguna.

| Folder | Isi |
| --- | --- |
| [`kotak-tanya/studio/`](kotak-tanya/studio/README.md) | Aplikasinya (Python/Flask + JS): cara menjalankan, alur kerja, variabel lingkungan, uji |
| `kotak-tanya/` | Mesin video: dunia 3D (`lib/`), `render.js`, `mix.js`, audio, Episode 1 |
| [`remixmate/`](remixmate/README.md) | AI RemixMate: perender transisi DJ (Python/FastAPI + React), aplikasi terpisah di subdomain sendiri |
| `deploy/` | Skrip pasang & auto-update VPS |

Demo statis: <https://ivanrayhannn.github.io/contentstudio/>

## Memasang di VPS (Ubuntu 24.04)

```bash
sudo bash deploy/vps-setup.sh          # pasang / perbarui
sudo bash deploy/vps-setup.sh admin    # buat akun admin, lalu situs dibuka
sudo bash deploy/auto-update.sh install   # opsional: ikuti branch utama otomatis
```

- Situs menjawab 503 sampai akun admin dibuat. Pendaftaran umum tertutup; admin membuat akun lain atau membuka pendaftaran di `/admin`.
- Lupa password admin? Jalankan lagi perintah `admin` dengan email yang sama.
- Database dan video ada di `/opt/kotaktanya/data`. **Folder ini yang perlu dicadangkan.**
- Kunci API (Claude, Google) diisi di `/etc/kotaktanya.env`, lalu `sudo systemctl restart kotaktanya`.

### Pindah dari studio versi lama (sebelum ada akun)

Skrip auto-update lama tidak bisa memasang versi ini: ia mencoba, gagal, lalu kembali ke versi lama. Setelah versi ini masuk branch utama, jalankan sekali di VPS:

```bash
cd /opt/kotaktanya/contentstudio
sudo -u kotaktanya git fetch origin
sudo -u kotaktanya git show origin/claude/beautiful-gates-uxxuwl:deploy/vps-setup.sh > /tmp/vps-setup.sh
sudo bash /tmp/vps-setup.sh
sudo bash /tmp/vps-setup.sh admin
```

Auto-update ikut diperbarui. Episode dan profil suara yang sudah diedit di VPS disalin ke proyek *Episode studio lama* milik admin, dan password situs yang lama (Caddy) diganti login studio.

## AI RemixMate di subdomain

Folder `remixmate/` adalah salinan [ai-remixmate](https://github.com/Chunduri-Aditya/ai-remixmate) (MIT): pilih dua lagu dari folder musik sendiri, aplikasi merender transisi yang beat-matched dan key-aware, atau satu mix sampai delapan lagu. Ia berdiri sendiri: venv, `node_modules`, library dan hasil render-nya terpisah dari studio.

Pasang di VPS yang sama, di subdomain sendiri (bawaan `remix.sentosapersada.my.id`, ganti lewat `REMIX_DOMAIN`). Arahkan dulu record DNS subdomain ke IP VPS:

```bash
sudo bash deploy/remixmate-setup.sh             # pasang / perbarui (unduh torch + Demucs, lama)
sudo bash deploy/remixmate-setup.sh password    # pasang password situs; API RemixMate tidak punya login sendiri
```

- API jalan di `127.0.0.1:8010` (unit systemd `remixmate`), UI React dibangun statis ke `/var/www/remixmate`, Caddy menyajikannya lewat `/etc/caddy/conf.d/remixmate.caddy`. Situs studio di domain utama tidak tersentuh.
- Library lagu dan hasil mix ada di `/opt/kotaktanya/data/remixmate` (ikut dicadangkan bersama `data`). Hasil mix dihapus otomatis setelah 30 hari atau lebih dari 50 mix.
- Tambah lagu dari VPS: `cd /opt/kotaktanya/contentstudio/remixmate && sudo -u kotaktanya env REMIXMATE_LIBRARY_LIBRARY_DIR=/opt/kotaktanya/data/remixmate/library .venv/bin/python -m scripts.scan /folder/musik --analyze` (tambah `--stems` untuk pemisahan stem Demucs, berat di CPU).
- Auto-update (`deploy/auto-update.sh`) ikut memperbarui RemixMate bila folder `remixmate/` berubah, dan menunda update selama ada render berjalan.
- Jalankan lokal: `cd remixmate && ./start.sh setup && ./start.sh` (butuh Python 3.12, Node 22, ffmpeg), lihat `remixmate/README.md`.

