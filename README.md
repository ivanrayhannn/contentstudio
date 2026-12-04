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
| `src/app/storyboard/page.tsx` | Halaman **Storyboard** (papan adegan per proyek), `?proyek=<id>`. |
| `src/components/storyboard/` | Komponen papan adegan: daftar proyek, garis waktu, kartu adegan. |
| `src/app/video/page.tsx` | Halaman **Video** (Generate Video): progres klip per adegan, render ulang, pratinjau klip, gabung jadi video utuh + pratinjaunya, `?proyek=<id>`. |
| `src/app/editor/page.tsx` | Halaman **Editor** video: pratinjau hasil edit, timeline klip/teks/narasi/musik, detail & riwayat versi, `?proyek=<id>&versi=<n>`. |
| `src/components/editor/` | Komponen halaman Editor. `src/components/sequence-player.tsx` = pemutar simulasi bersama (pratinjau klip, video utuh, editor). |
| `src/components/video/` | Komponen halaman Video. `src/components/project-picker.tsx` & `empty-state.tsx` dipakai bersama halaman tahap. |
| `src/lib/types.ts` | Tipe domain, mengikuti skema database di PRD. |
| `src/lib/data/` | Lapisan data SQLite (proyek, storyline & babak, job) — dipakai Server Action & API. |
| `src/app/api/` | REST API proyek & job (lihat di bawah). |
| `src/lib/worker/` | Worker job AI + penyusun storyline (Claude / template). |
| `src/lib/mock-data.ts` | Data contoh untuk `db:seed` + pengaturan panel Data tiruan. |
| `src/lib/mock-editor.ts` | Versi video (`video_versions` + `edit_state`) & pustaka musik **tiruan**, dibaca lewat `src/lib/data/editor.ts`. |
| `src/lib/mock-videos.ts` | Klip & video **tiruan** (sementara, sampai tabel `clips`/`videos` ada), dibaca lewat `src/lib/data/videos.ts`. |
| `src/lib/mock-storyboards.ts` | Storyboard **tiruan** (sementara, sampai tabel `storyboards`/`scenes` ada), dibaca lewat `src/lib/data/storyboards.ts` dan disimpan ke `data/storyboards.json` (`src/lib/data/storyboard-file.ts`). |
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
| `npm run db:seed` | Tambah 5 proyek, 2 storyline, & 4 job contoh (aman diulang; yang sudah ada dilewati). |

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
| `GET /api/storylines/:id` | Storyline beserta babaknya (urut). | `200 { storyline }`, `404` |
| `POST /api/storylines/:id/beats` | Tambah babak `{ label, index?, content?, durationEstimate? }`; `index` kosong = paling akhir. | `201 { beat }`, `404`, `422` |
| `PUT /api/storylines/:id/beats/order` | Susun ulang: `{ beatIds }` berisi tepat semua id babak dalam urutan baru. | `200 { beats }`, `404`, `422` |
| `PATCH /api/beats/:id` | Ubah sebagian dari `{ content, label, durationEstimate }`. | `200 { beat }`, `400`, `404`, `422` |
| `DELETE /api/beats/:id` | Hapus babak; babak terakhir storyline tidak bisa dihapus. | `200 { beat }`, `404`, `409` |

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

## Panel "Data tiruan"

Proyek, storyline & babak, dan job AI tersimpan di SQLite. Storyboard masih
data tiruan: storyline contoh "Resep Kopi Nenek" dan "Pasar Pagi Bu Tini"
sudah punya papan adegan, dan tombol **Buat Storyboard**/**Buat Ulang**
menjalankan job tiruan (± 7 detik, progres per tahap) yang memecah babak
storyline jadi adegan 5–10 detik. Mode **Atur adegan** mengubah urutan dan
durasi adegan (1–60 dtk), menyisipkan adegan, dan menghapusnya dengan
konfirmasi (bisa diurungkan); semua tersimpan otomatis.

Selama storyboard masih tiruan, papan (storyboard, adegan, job) disimpan ke
**penyimpanan lokal** `data/storyboards.json` di samping database (ikut
`DATABASE_PATH`, diabaikan git), jadi tetap ada setelah server di-restart.
Hapus berkas itu untuk kembali ke data contoh. Berkas yang rusak disisihkan
otomatis (`storyboards.json.rusak-<waktu>`); bila disk gagal ditulis, papan
menampilkan "Belum tersimpan ke komputer" dan mencoba lagi pada perubahan
berikutnya.

Klip dan video di halaman **Video** juga tiruan dan hanya hidup di memori
(kembali ke contoh saat server di-restart). **Generate Video** mengantrekan klip untuk
adegan yang belum punya klip (adegan tanpa deskripsi visual dilewati); klip
dibuat bergiliran ± 6 detik per adegan dan statusnya diperbarui otomatis tiap
detik (dijeda saat tab tidak dibuka), dengan toast saat klip siap atau gagal —
toast gagal punya tombol **Render ulang**. Klip siap bisa dipratinjau. Setelah
"Generate Video", video utuh digabung otomatis begitu semua klip siap
(termasuk setelah klip gagal dirender ulang). Penggabungan juga bisa dipicu manual: setelah semua klip siap,
**Gabung jadi video** menjalankan job
render tiruan (± 5 detik, 4 tahap) yang menyusun klip sesuai urutan storyboard
menjadi video utuh versi baru; hasilnya diputar dengan pemutar simulasi per
adegan. Bila urutan/klip/teks adegan berubah sesudahnya, muncul **Gabung
ulang**; versi lama tetap bisa diputar selama versi baru digabung atau bila
penggabungan gagal. "Resep Kopi Nenek" sudah punya video utuh versi 1;
"Pasar Pagi Bu Tini" cocok untuk mencoba Generate → gabung otomatis.

Halaman **Editor** membuka video utuh yang sudah berhasil digabung. Setiap
versi hasil gabung otomatis punya edit state awal (klip utuh sesuai urutan,
teks di layar tiap adegan, narasi 100%, musik "Akustik Pagi" 30%) dan
tercatat di riwayat versi (di memori). Timeline mengikuti pemutar: klik
jalur untuk pindah posisi, klik klip/teks untuk melihat detailnya, Spasi
untuk putar/jeda. Simpan versi dan unduh belum tersambung.

Panel
**Data tiruan** di sidebar hanya alat bantu untuk mencoba keadaan yang sulit
dicapai; pengaturannya hidup di memori dan kembali mati saat server di-restart:

- **Simulasikan job gagal** — job storyline/storyboard yang diantrekan selanjutnya gagal di 40% dengan pesan error realistis; klip gagal di 60% dan penggabungan video di 70%.
- **Tampilkan ruang kosong** — daftar proyek tampil kosong (data tidak dihapus).
