import "server-only";

import { findActiveJob, findNewerJob, getJob, insertQueuedJob } from "@/lib/data/ai-jobs";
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

export type RetryStorylineJobResult =
  | { ok: true; job: AiJob; reused: boolean }
  | { ok: false; reason: "not_found" | "not_failed" | "unsupported"; job?: AiJob };

/**
 * Coba lagi job storyline yang gagal: antrekan job baru untuk proyek yang
 * sama. Baris yang gagal tetap disimpan sebagai riwayat (pesan error, token).
 *
 * Idempoten: bila job itu sudah pernah dicoba lagi (ada job storyline yang
 * lebih baru untuk proyek tersebut), job terbaru itu yang dikembalikan
 * (`reused: true`) — klik ganda tidak membuat dua job.
 */
export async function retryStorylineJob(jobId: string): Promise<RetryStorylineJobResult> {
  const failed = getJob(jobId);
  if (!failed) return { ok: false, reason: "not_found" };
  if (failed.jobType !== "storyline") return { ok: false, reason: "unsupported", job: failed };

  const newer = findNewerJob(failed);
  if (newer) {
    kickWorker();
    return { ok: true, job: getJob(newer.id) ?? newer, reused: true };
  }
  if (failed.status !== "failed") return { ok: false, reason: "not_failed", job: failed };

  const started = await startStorylineJob(failed.projectId);
  // Proyek terhapus → job-nya ikut terhapus, jadi `failed` tadi tidak akan ada.
  if (!started) return { ok: false, reason: "not_found" };
  return { ok: true, job: started.job, reused: started.reused };
}
