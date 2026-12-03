import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import { projects } from "@/db/schema/projects";
import { nowIso, oneOf } from "@/db/schema/shared";
import { BEAT_LABELS } from "@/lib/types";
import { BEAT_CONTENT_MAX } from "@/lib/validation/storyline";

/**
 * storylines — hasil storyline per proyek. Tiap "Buat ulang" menambah baris
 * dengan `version` + 1; Ruang Cerita menampilkan versi tertinggi.
 */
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
    // Satu nomor versi per proyek; juga indeks untuk "versi terbaru".
    uniqueIndex("storylines_project_version_idx").on(t.projectId, t.version),
    check("storylines_version_check", sql`${t.version} >= 1`),
  ],
);

/**
 * story_beats — babak/poin dalam storyline, berurutan menurut `order_index`
 * (0, 1, 2, …). Babak baru boleh kosong dulu; isinya dibatasi sepanjang
 * `BEAT_CONTENT_MAX`, sama dengan validasi editor.
 */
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
    check(
      "story_beats_content_length_check",
      sql.raw(`length("content") <= ${BEAT_CONTENT_MAX}`),
    ),
  ],
);

export type StorylineRow = typeof storylines.$inferSelect;
export type NewStorylineRow = typeof storylines.$inferInsert;
export type StoryBeatRow = typeof storyBeats.$inferSelect;
export type NewStoryBeatRow = typeof storyBeats.$inferInsert;
