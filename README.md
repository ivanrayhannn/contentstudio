# Studio Cerita

Studio konten lokal bertenaga AI untuk kreator solo:
**ide → storyline → storyboard → video → edit → library berjadwal.**
Berjalan di komputer sendiri (`localhost`), tanpa akun.

## Menjalankan

```bash
npm install
npm run dev
```

Buka <http://localhost:3000>.

## Stack

Next.js (App Router) + TypeScript · Tailwind CSS v4 + shadcn/ui ·
SQLite (better-sqlite3) + Drizzle ORM. Antrean `ai_jobs` dan MCP menyusul.

## Struktur

| Path | Isi |
| --- | --- |
| `src/app/page.tsx` | Halaman **Ruang Cerita** (daftar proyek + storyline). Proyek terpilih lewat `?proyek=<id>`. |
| `src/components/ruang-cerita/` | Komponen halaman Ruang Cerita. |
| `src/lib/types.ts` | Tipe domain, mengikuti skema database di PRD. |
| `src/lib/data/projects.ts` | Lapisan data (kontrak untuk backend). Saat ini membaca data tiruan. |
| `src/lib/mock-data.ts` | Data tiruan fase frontend. |
| `src/db/schema/` | Skema Drizzle: `projects` + `ai_jobs` (`projects.ts`), `storylines` + `story_beats` (`storylines.ts`). |
| `src/db/index.ts` | Koneksi SQLite (`getDb()`), menerapkan migrasi otomatis saat dibuka. |
| `drizzle/` | Berkas migrasi SQL hasil `npm run db:generate` (ikut di-commit). |

## Database

Data disimpan di berkas SQLite lokal `data/studio-cerita.db` (tidak ikut git).
Ganti lokasinya lewat variabel `DATABASE_PATH` bila perlu. Berkas dan
tabelnya dibuat otomatis saat aplikasi pertama kali membuka database.

| Perintah | Fungsi |
| --- | --- |
| `npm run db:generate` | Buat migrasi baru di `drizzle/` setelah mengubah `src/db/schema/`. |
| `npm run db:migrate` | Terapkan migrasi ke database tanpa menjalankan aplikasi. |
| `npm run db:studio` | Lihat & ubah isi database lewat Drizzle Studio. |

## Mode data tiruan (fase frontend)

Selama backend belum ada, semua data hidup di memori server
(`src/lib/mock-data.ts`) dan kembali ke data awal saat server di-restart.
Job "Buat Storyline" disimulasikan (Menunggu → Diproses → Selesai, ±7 detik).

Panel **Data tiruan** di sidebar membantu mencoba keadaan yang sulit dicapai:

- **Simulasikan job gagal** — job berikutnya gagal di 40% dengan pesan error realistis.
- **Tampilkan ruang kosong** — daftar proyek tampil kosong (data tidak dihapus).
