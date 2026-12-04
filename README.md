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
| `src/app/api/` | REST API proyek & job (lihat di bawah). |
| `src/lib/worker/` | Worker job AI + penyusun storyline (Claude / template). |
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
| `npm run db:seed` | Tambah 5 proyek & 4 job contoh (aman diulang; yang sudah ada dilewati). |

## API proyek

Semua body memakai `Content-Type: application/json`; aturan validasi sama
dengan form di UI. Error berbentuk `{ "error": "…", "fields": { … } }`.

| Metode & path | Fungsi | Respons |
| --- | --- | --- |
| `GET /api/projects` | Daftar proyek, terbaru diperbarui di atas. | `200 { projects }` |
| `POST /api/projects` | Buat proyek dari `{ title, idea, tone, targetDuration }`. | `201 { project }`, `422` bila tidak valid |
| `GET /api/projects/:id` | Proyek + storyline terbaru + job terakhir. | `200`, `404` |
| `PATCH /api/projects/:id` | Ubah sebagian dari `{ title, tone, targetDuration }`. | `200 { project }`, `400`, `404`, `422` |
| `POST /api/projects/:id/storyline` | Antrekan job "Buat Storyline" (body boleh `{}`). Job aktif yang sudah ada dipakai ulang (`reused: true`). | `202 { job, reused, statusUrl }`, `404` |
| `GET /api/jobs/:id` | Status proses job: `queued` → `running` (`progress` 0–100) → `done` / `failed` (`errorMessage`). | `200 { job }`, `404` |
| `POST /api/jobs/:id/retry` | Coba lagi job storyline yang gagal (body boleh `{}`). Job baru diantrekan; job gagal tetap tersimpan. Bila sudah pernah dicoba lagi, job terbarunya dikembalikan. | `202 { job, reused: false }`, `200 { job, reused: true }`, `404`, `409`, `422` |

## Job AI

Setiap permintaan AI dicatat di tabel `ai_jobs` lalu dikerjakan **satu per
satu** oleh worker di dalam proses aplikasi (`src/lib/worker/`). UI, API, dan
nanti MCP membaca status yang sama dari database. Bila aplikasi ditutup saat
job berjalan, job itu ditandai gagal begitu aplikasi menyala lagi dan bisa
dicoba ulang.

## Menyambungkan AI (Claude)

Storyline disusun oleh **Claude** (`claude-opus-5-5`) dalam tiga babak —
pembuka/hook, konflik (2–3 poin), penutup — lewat structured outputs, lalu
diperiksa urutannya dan durasinya disesuaikan dengan durasi target.

1. Salin `.env.example` menjadi `.env`.
2. Isi `ANTHROPIC_API_KEY` (dari platform.claude.com → API keys), lalu
   restart `npm run dev`.

Tanpa kredensial, aplikasi tetap bisa dipakai: storyline disusun dari
**template lokal** dan detail proyek menampilkan "Model: Template lokal".
Pakai `STUDIO_CERITA_AI=claude` bila kredensialmu dari `ant auth login`,
atau `STUDIO_CERITA_AI=template` untuk mematikan AI sementara.

Catatan:
- Proyek bermodel Gemini/OpenAI **sementara ikut memakai Claude** (tercatat
  di detail proyek). Penyedia lain menyusul.
- Bila Claude menolak sebuah ide karena alasan keamanan, API otomatis
  mencoba model cadangan (`fallbacks: "default"`); bila tetap ditolak, job
  gagal dengan pesan yang jelas.
- Pemakaian token tiap job tercatat di `ai_jobs.tokens_used`.
- "Simulasikan job gagal" selalu memakai template, jadi tidak memakai kuota.

## Mode data tiruan (fase frontend)

Proyek dan job AI sudah tersimpan di SQLite. Storyline masih hidup di memori
server (`src/lib/mock-data.ts`) dan kembali ke data awal saat server
di-restart — contoh storyline-nya terhubung ke proyek hasil `npm run db:seed`.

Panel **Data tiruan** di sidebar membantu mencoba keadaan yang sulit dicapai:

- **Simulasikan job gagal** — job yang diantrekan selanjutnya gagal di 40% dengan pesan error realistis.
- **Tampilkan ruang kosong** — daftar proyek tampil kosong (data tidak dihapus).
