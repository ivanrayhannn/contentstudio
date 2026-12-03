import "server-only";

import { findActiveJob, getJob, insertQueuedJob } from "@/lib/data/ai-jobs";
import { findProject } from "@/lib/data/projects";
import { mockSettings } from "@/lib/mock-data";
import type { AiJob } from "@/lib/types";
import { kickWorker, setJobOptions } from "@/lib/worker";
import { SIMULATED_ERRORS } from "@/lib/worker/storyline-generator";

export interface StartStorylineJobResult {
  job: AiJob;
  /** `true` bila proyek sudah punya job storyline aktif dan job itu yang dikembalikan. */
  reused: boolean;
}

/**
 * Antrekan job "Buat Storyline" (baris `ai_jobs`, job_type = storyline) lalu
 * bangunkan worker. Bila proyek sudah punya job storyline yang menunggu /
 * diproses, job itu yang dikembalikan — tidak ada job ganda.
 * Mengembalikan `null` bila proyek tidak ditemukan.
 */
export async function startStorylineJob(
  projectId: string,
): Promise<StartStorylineJobResult | null> {
  if (!findProject(projectId)) return null;

  const active = findActiveJob(projectId, "storyline");
  if (active) {
    kickWorker();
    return { job: active, reused: true };
  }

  const job = insertQueuedJob(projectId, "storyline");
  if (mockSettings.failJobs) {
    setJobOptions(job.id, {
      failAtProgress: 40,
      failMessage: SIMULATED_ERRORS[failCounter++ % SIMULATED_ERRORS.length],
    });
  }
  kickWorker();
  // Worker langsung mengambil job bila antrean kosong — kembalikan status terkini.
  return { job: getJob(job.id) ?? job, reused: false };
}

let failCounter = 0;
