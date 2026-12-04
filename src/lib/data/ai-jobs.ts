import "server-only";

import { and, asc, desc, eq, gt, inArray } from "drizzle-orm";

import { getDb } from "@/db";
import { aiJobs, type AiJobRow } from "@/db/schema";
import type { AiJob, JobType } from "@/lib/types";

/** Akses tabel `ai_jobs` — antrean lokal untuk semua proses AI/render. */

export type JobPatch = Partial<
  Pick<AiJob, "status" | "progress" | "errorMessage" | "tokensUsed" | "startedAt" | "finishedAt">
>;

const ACTIVE = ["queued", "running"] as const;

export function getJob(jobId: string): AiJob | null {
  return getDb().select().from(aiJobs).where(eq(aiJobs.id, jobId)).get() ?? null;
}

/** Job terbaru (menurut waktu dibuat) satu proyek. */
export function latestJobFor(projectId: string): AiJob | null {
  return (
    getDb()
      .select()
      .from(aiJobs)
      .where(eq(aiJobs.projectId, projectId))
      .orderBy(desc(aiJobs.createdAt))
      .limit(1)
      .get() ?? null
  );
}

/** Job terbaru tiap proyek, untuk daftar proyek (satu kueri). */
export function latestJobsByProject(): Map<string, AiJob> {
  const latest = new Map<string, AiJob>();
  const rows = getDb().select().from(aiJobs).orderBy(desc(aiJobs.createdAt)).all();
  for (const row of rows) if (!latest.has(row.projectId)) latest.set(row.projectId, row);
  return latest;
}

/** Job yang masih menunggu/diproses untuk proyek & jenis tertentu. */
export function findActiveJob(projectId: string, jobType: JobType): AiJob | null {
  return (
    getDb()
      .select()
      .from(aiJobs)
      .where(
        and(
          eq(aiJobs.projectId, projectId),
          eq(aiJobs.jobType, jobType),
          inArray(aiJobs.status, [...ACTIVE]),
        ),
      )
      .orderBy(desc(aiJobs.createdAt))
      .limit(1)
      .get() ?? null
  );
}

/** Job sejenis untuk proyek yang sama yang dibuat setelah `job` (terbaru dulu). */
export function findNewerJob(job: AiJob): AiJob | null {
  return (
    getDb()
      .select()
      .from(aiJobs)
      .where(
        and(
          eq(aiJobs.projectId, job.projectId),
          eq(aiJobs.jobType, job.jobType),
          gt(aiJobs.createdAt, job.createdAt),
        ),
      )
      .orderBy(desc(aiJobs.createdAt))
      .limit(1)
      .get() ?? null
  );
}

export function insertQueuedJob(projectId: string, jobType: JobType): AiJob {
  return getDb()
    .insert(aiJobs)
    .values({
      id: `job_${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      jobType,
      status: "queued",
      progress: 0,
      createdAt: new Date().toISOString(),
    })
    .returning()
    .get();
}

/** Job tertua yang masih menunggu (FIFO). */
export function nextQueuedJob(): AiJobRow | null {
  return (
    getDb()
      .select()
      .from(aiJobs)
      .where(eq(aiJobs.status, "queued"))
      .orderBy(asc(aiJobs.createdAt))
      .limit(1)
      .get() ?? null
  );
}

export function updateJob(jobId: string, patch: JobPatch): AiJob | null {
  return getDb().update(aiJobs).set(patch).where(eq(aiJobs.id, jobId)).returning().get() ?? null;
}

/**
 * Job berstatus `running` saat worker baru menyala pasti tertinggal dari
 * proses sebelumnya (server dimatikan di tengah jalan) — tandai gagal agar
 * bisa dicoba lagi. Mengembalikan jumlah job yang ditandai.
 */
export function failInterruptedJobs(message: string): number {
  return getDb()
    .update(aiJobs)
    .set({ status: "failed", errorMessage: message, finishedAt: new Date().toISOString() })
    .where(eq(aiJobs.status, "running"))
    .run().changes;
}
