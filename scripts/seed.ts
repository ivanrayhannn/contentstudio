/**
 * Isi database dengan proyek, storyline, dan riwayat job contoh (`npm run db:seed`).
 * Aman dijalankan berulang: baris yang id-nya sudah ada dilewati.
 */
import { aiJobs, projects, storyBeats, storylines } from "@/db/schema";
import { openDatabase } from "@/db/client";
import { sampleJobs, sampleProjects, sampleStorylines } from "@/lib/mock-data";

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

// Storyline baru disisipkan bersama babaknya; yang sudah ada dilewati utuh.
let insertedStorylines = 0;
db.transaction((tx) => {
  for (const { beats, ...storyline } of sampleStorylines) {
    const row = tx
      .insert(storylines)
      .values({ ...storyline, createdAt: toUtc(storyline.createdAt) })
      .onConflictDoNothing()
      .returning({ id: storylines.id })
      .get();
    if (!row) continue;
    tx.insert(storyBeats).values(beats).run();
    insertedStorylines++;
  }
});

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
  `Storyline contoh: ${insertedStorylines} ditambahkan, ${sampleStorylines.length - insertedStorylines} sudah ada.`,
);
console.log(
  `Job contoh: ${insertedJobs.length} ditambahkan, ${sampleJobs.length - insertedJobs.length} sudah ada.`,
);
sqlite.close();
