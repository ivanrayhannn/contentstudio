# KOTAK TANYA Studio

Satu aplikasi web dari ide sampai tayang:
**ide cerita → storyline → storyboard → generate video 3D → edit suara & subtitle → publish YouTube**, dengan akun per pengguna.

| Folder | Isi |
| --- | --- |
| [`kotak-tanya/studio/`](kotak-tanya/studio/README.md) | Aplikasinya (Python/Flask + JS): cara menjalankan, alur kerja, variabel lingkungan, uji |
| `kotak-tanya/` | Mesin video: dunia 3D (`lib/`), `render.js`, `mix.js`, audio, Episode 1 |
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
