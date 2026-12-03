/**
 * Isi database dengan proyek & riwayat job contoh (`npm run db:seed`).
 * Aman dijalankan berulang: baris yang id-nya sudah ada dilewati.
 */
import { aiJobs, projects } from "@/db/schema";
import { openDatabase } from "@/db/client";
import { sampleJobs, sampleProjects } from "@/lib/mock-data";

const { db, sqlite } = openDatabase();

// Simpan waktu sebagai ISO UTC supaya urutan teks di SQL = urutan waktu.
const toUtc = (iso: string) => new Date(iso).toISOString();

const inserted = db
  .insert(projects)
  .values(
    sampleProjects.map((p) => ({ ...p, createdAt: toUtc(p.createdAt), updatedAt: toUtc(p.updatedAt) })),
  )
  .onConflictDoNothing({ target: projects.id })
  .returning({ id: projects.id })
  .all();

const toUtcOrNull = (iso: string | null) => (iso ? toUtc(iso) : null);
const insertedJobs = db
  .insert(aiJobs)
  .values(
    sampleJobs.map((j) => ({
      ...j,
      startedAt: toUtcOrNull(j.startedAt),
      finishedAt: toUtcOrNull(j.finishedAt),
      createdAt: toUtc(j.createdAt),
    })),
  )
  .onConflictDoNothing({ target: aiJobs.id })
  .returning({ id: aiJobs.id })
  .all();

console.log(
  `Proyek contoh: ${inserted.length} ditambahkan, ${sampleProjects.length - inserted.length} sudah ada.`,
);
console.log(
  `Job contoh: ${insertedJobs.length} ditambahkan, ${sampleJobs.length - insertedJobs.length} sudah ada.`,
);
sqlite.close();
