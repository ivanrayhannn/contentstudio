import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { nowIso, oneOf } from "@/db/schema/shared";
import {
  JOB_STATUSES,
  JOB_TYPES,
  MODEL_PROVIDERS,
  PLATFORMS,
  PROJECT_STATUSES,
} from "@/lib/types";

/** projects — wadah satu ide/cerita (PRD bagian 6). */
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
export type AiJobRow = typeof aiJobs.$inferSelect;
export type NewAiJobRow = typeof aiJobs.$inferInsert;
