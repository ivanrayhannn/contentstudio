import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import {
  BEAT_LABELS,
  JOB_STATUSES,
  JOB_TYPES,
  MODEL_PROVIDERS,
  PLATFORMS,
  PROJECT_STATUSES,
} from "@/lib/types";

/**
 * Skema SQLite Ruang Cerita (PRD bagian 6): proyek, storyline, babak, dan job AI.
 *
 * - Satu pengguna lokal: tidak ada tabel `users` dan kolom `user_id`.
 * - Waktu disimpan sebagai teks ISO 8601 agar sama persis dengan kontrak
 *   frontend (`src/lib/types.ts`) dan bisa diurutkan dengan `Date.parse`.
 * - Nilai enum dijaga dua lapis: tipe TypeScript lewat `enum`, dan `CHECK`
 *   di database supaya data dari luar aplikasi (mis. tool MCP) tetap valid.
 *
 * Mengubah file ini? Jalankan `npm run db:generate` untuk membuat migrasi baru.
 */

/** `CHECK (kolom IN ('a', 'b'))` dari daftar nilai enum. */
function oneOf(column: string, values: readonly string[]) {
  const list = values.map((v) => `'${v}'`).join(", ");
  return sql.raw(`"${column}" IN (${list})`);
}

/** Waktu sekarang dalam ISO 8601 UTC — bawaan kolom waktu di database. */
const nowIso = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

/** projects — wadah satu ide/cerita. */
export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    idea: text("idea").notNull(),
    platform: text("platform", { enum: PLATFORMS }).notNull().default("tiktok"),
    /** Durasi target dalam detik. */
    targetDuration: integer("target_duration").notNull().default(60),
    tone: text("tone").notNull(),
    status: text("status", { enum: PROJECT_STATUSES }).notNull().default("draft"),
    /** Penyedia model teks yang dipilih untuk proyek ini. */
    modelProvider: text("model_provider", { enum: MODEL_PROVIDERS })
      .notNull()
      .default("anthropic"),
    createdAt: text("created_at").notNull().default(nowIso),
    updatedAt: text("updated_at").notNull().default(nowIso),
  },
  (t) => [
    index("projects_updated_at_idx").on(t.updatedAt),
    check("projects_platform_check", oneOf("platform", PLATFORMS)),
    check("projects_status_check", oneOf("status", PROJECT_STATUSES)),
    check("projects_model_provider_check", oneOf("model_provider", MODEL_PROVIDERS)),
    check("projects_target_duration_check", sql`${t.targetDuration} > 0`),
  ],
);

/** storylines — hasil storyline per proyek; tiap generate ulang menambah versi. */
export const storylines = sqliteTable(
  "storylines",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (t) => [
    uniqueIndex("storylines_project_version_idx").on(t.projectId, t.version),
    check("storylines_version_check", sql`${t.version} >= 1`),
  ],
);

/** story_beats — babak/poin dalam storyline, berurutan menurut `order_index`. */
export const storyBeats = sqliteTable(
  "story_beats",
  {
    id: text("id").primaryKey(),
    storylineId: text("storyline_id")
      .notNull()
      .references(() => storylines.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
    label: text("label", { enum: BEAT_LABELS }).notNull(),
    content: text("content").notNull().default(""),
    /** Perkiraan durasi babak dalam detik. */
    durationEstimate: integer("duration_estimate").notNull().default(5),
  },
  (t) => [
    // Tidak unik: memindah urutan babak menukar dua nilai dalam satu transaksi.
    index("story_beats_storyline_order_idx").on(t.storylineId, t.orderIndex),
    check("story_beats_label_check", oneOf("label", BEAT_LABELS)),
    check("story_beats_order_index_check", sql`${t.orderIndex} >= 0`),
    check("story_beats_duration_check", sql`${t.durationEstimate} >= 0`),
  ],
);

/** ai_jobs — catatan setiap proses AI/render (antrean job lokal). */
export const aiJobs = sqliteTable(
  "ai_jobs",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    jobType: text("job_type", { enum: JOB_TYPES }).notNull(),
    status: text("status", { enum: JOB_STATUSES }).notNull().default("queued"),
    /** 0–100 */
    progress: integer("progress").notNull().default(0),
    errorMessage: text("error_message"),
    tokensUsed: integer("tokens_used"),
    startedAt: text("started_at"),
    finishedAt: text("finished_at"),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (t) => [
    index("ai_jobs_project_created_idx").on(t.projectId, t.createdAt),
    index("ai_jobs_status_idx").on(t.status),
    check("ai_jobs_job_type_check", oneOf("job_type", JOB_TYPES)),
    check("ai_jobs_status_check", oneOf("status", JOB_STATUSES)),
    check("ai_jobs_progress_check", sql`${t.progress} BETWEEN 0 AND 100`),
  ],
);

export type ProjectRow = typeof projects.$inferSelect;
export type NewProjectRow = typeof projects.$inferInsert;
export type StorylineRow = typeof storylines.$inferSelect;
export type NewStorylineRow = typeof storylines.$inferInsert;
export type StoryBeatRow = typeof storyBeats.$inferSelect;
export type NewStoryBeatRow = typeof storyBeats.$inferInsert;
export type AiJobRow = typeof aiJobs.$inferSelect;
export type NewAiJobRow = typeof aiJobs.$inferInsert;
