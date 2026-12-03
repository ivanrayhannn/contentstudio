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
| `src/lib/data/projects.ts` | Lapisan data proyek (SQLite) — dipakai Server Action & API. |
| `src/app/api/projects/` | REST API proyek (lihat di bawah). |
| `src/lib/mock-data.ts` | Proyek contoh untuk seed + storyline & job tiruan (di memori). |
| `src/db/schema/` | Skema Drizzle: `projects` + `ai_jobs` (`projects.ts`), `storylines` + `story_beats` (`storylines.ts`). |
| `src/db/index.ts` | Koneksi SQLite (`getDb()`), menerapkan migrasi otomatis saat dibuka. |
| `drizzle/` | Berkas migrasi SQL hasil `npm run db:generate` (ikut di-commit). |

## Database

Data disimpan di berkas SQLite lokal `data/studio-cerita.db` (tidak ikut git).
Ganti lokasinya lewat variabel `DATABASE_PATH` bila perlu. Berkas dan
tabelnya dibuat otomatis saat aplikasi pertama kali membuka database, jadi
aplikasi baru mulai kosong. Mau langsung mencoba dengan contoh? Jalankan
`npm run db:seed`.

| Perintah | Fungsi |
| --- | --- |
| `npm run db:generate` | Buat migrasi baru di `drizzle/` setelah mengubah `src/db/schema/`. |
| `npm run db:migrate` | Terapkan migrasi ke database tanpa menjalankan aplikasi. |
| `npm run db:studio` | Lihat & ubah isi database lewat Drizzle Studio. |
| `npm run db:seed` | Tambah 5 proyek contoh (aman diulang; yang sudah ada dilewati). |

## API proyek

Semua body memakai `Content-Type: application/json`; aturan validasi sama
dengan form di UI. Error berbentuk `{ "error": "…", "fields": { … } }`.

| Metode & path | Fungsi | Respons |
| --- | --- | --- |
| `GET /api/projects` | Daftar proyek, terbaru diperbarui di atas. | `200 { projects }` |
| `POST /api/projects` | Buat proyek dari `{ title, idea, tone, targetDuration }`. | `201 { project }`, `422` bila tidak valid |
| `GET /api/projects/:id` | Proyek + storyline terbaru + job terakhir. | `200`, `404` |
| `PATCH /api/projects/:id` | Ubah sebagian dari `{ title, tone, targetDuration }`. | `200 { project }`, `400`, `404`, `422` |

## Mode data tiruan (fase frontend)

Proyek sudah tersimpan di SQLite. Storyline dan job AI masih hidup di memori
server (`src/lib/mock-data.ts`) dan kembali ke data awal saat server
di-restart — contoh storyline-nya terhubung ke proyek hasil `npm run db:seed`.
Job "Buat Storyline" disimulasikan (Menunggu → Diproses → Selesai, ±7 detik).

Panel **Data tiruan** di sidebar membantu mencoba keadaan yang sulit dicapai:

- **Simulasikan job gagal** — job berikutnya gagal di 40% dengan pesan error realistis.
- **Tampilkan ruang kosong** — daftar proyek tampil kosong (data tidak dihapus).
