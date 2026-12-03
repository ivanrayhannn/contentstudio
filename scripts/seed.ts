/**
 * Isi database dengan proyek contoh (`npm run db:seed`).
 * Aman dijalankan berulang: proyek yang id-nya sudah ada dilewati.
 */
import { projects } from "@/db/schema";
import { openDatabase } from "@/db/client";
import { sampleProjects } from "@/lib/mock-data";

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

console.log(
  `Proyek contoh: ${inserted.length} ditambahkan, ${sampleProjects.length - inserted.length} sudah ada.`,
);
sqlite.close();
