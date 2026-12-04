import "server-only";

import {
  failInterruptedJobs,
  getJob,
  nextQueuedJob,
  updateJob,
} from "@/lib/data/ai-jobs";
import { findProject, markStorylineGenerated } from "@/lib/data/projects";
import { saveGeneratedStoryline } from "@/lib/data/storylines";
import type { AiJob } from "@/lib/types";
import { getStorylineEngine } from "@/lib/worker/ai-engine";
import { generateStorylineWithClaude } from "@/lib/worker/claude-storyline";
import {
  generateStorylineFromTemplate,
  GenerationError,
  isGenerationError,
  type StorylineGenerator,
} from "@/lib/worker/storyline-generator";

/**
 * Worker job AI — satu proses, satu job pada satu waktu (PRD: "tabel
 * `ai_jobs` + worker proses tunggal").
 *
 * - Antrean = baris `ai_jobs` berstatus `queued`, diambil urut waktu dibuat.
 * - Progres, hasil, dan error ditulis ke database, jadi UI, API, dan (nanti)
 *   MCP membaca status yang sama.
 * - Saat pertama menyala, job `running` sisa proses sebelumnya ditandai gagal.
 */

export const INTERRUPTED_MESSAGE =
  "Proses terhenti karena aplikasi ditutup sebelum selesai. Coba lagi.";

export interface JobRunOptions {
  failAtProgress?: number;
  failMessage?: string;
}

interface WorkerState {
  recovered: boolean;
  running: boolean;
  /** Opsi per job (mis. simulasi gagal) — hanya hidup di memori proses. */
  options: Map<string, JobRunOptions>;
}

const globalWorker = globalThis as typeof globalThis & { __studioCeritaWorker?: WorkerState };

function state(): WorkerState {
  return (globalWorker.__studioCeritaWorker ??= {
    recovered: false,
    running: false,
    options: new Map(),
  });
}

/** Simpan opsi untuk job yang baru diantrekan. */
export function setJobOptions(jobId: string, options: JobRunOptions): void {
  state().options.set(jobId, options);
}

/**
 * Pastikan worker berjalan bila ada job menunggu. Aman dipanggil berkali-kali
 * (mis. tiap halaman dibaca); tidak menunggu job selesai.
 */
export function kickWorker(): void {
  const s = state();
  if (!s.recovered) {
    s.recovered = true;
    const count = failInterruptedJobs(INTERRUPTED_MESSAGE);
    if (count > 0) console.warn(`[worker] ${count} job terhenti ditandai gagal.`);
    console.info(`[worker] penyusun storyline: ${getStorylineEngine()}`);
  }
  if (s.running) return;
  s.running = true;
  void drain(s).finally(() => {
    s.running = false;
  });
}

async function drain(s: WorkerState): Promise<void> {
  for (let job = nextQueuedJob(); job; job = nextQueuedJob()) {
    await runJob(s, job);
  }
}

async function runJob(s: WorkerState, job: AiJob): Promise<void> {
  const options = s.options.get(job.id) ?? {};
  s.options.delete(job.id);
  updateJob(job.id, { status: "running", progress: 0, startedAt: new Date().toISOString() });

  try {
    if (job.jobType !== "storyline") {
      throw new GenerationError(`Jenis job "${job.jobType}" belum didukung.`);
    }
    const project = findProject(job.projectId);
    if (!project) throw new GenerationError("Proyek sudah tidak ada.");

    const result = await pickGenerator(options)(project, {
      ...options,
      onProgress: (progress) => {
        // Proyek bisa dihapus saat job berjalan (baris job ikut terhapus).
        if (getJob(job.id)) updateJob(job.id, { progress });
      },
    });

    const finishedAt = new Date().toISOString();
    saveGeneratedStoryline(project.id, result, finishedAt);
    markStorylineGenerated(project.id, finishedAt);
    updateJob(job.id, {
      status: "done",
      progress: 100,
      tokensUsed: result.tokensUsed,
      errorMessage: null,
      finishedAt,
    });
  } catch (error) {
    const known = isGenerationError(error);
    const message = known
      ? error.message
      : "Terjadi kesalahan tak terduga saat menyusun storyline. Coba lagi.";
    if (!known) console.error(`[worker] job ${job.id} gagal`, error);
    updateJob(job.id, {
      status: "failed",
      errorMessage: message,
      finishedAt: new Date().toISOString(),
    });
  }
}

/**
 * Claude bila kredensial tersedia, selain itu template lokal. Simulasi gagal
 * (panel "Data tiruan") selalu memakai template agar tidak memakai kuota API.
 */
function pickGenerator(options: JobRunOptions): StorylineGenerator {
  if (options.failAtProgress !== undefined) return generateStorylineFromTemplate;
  return getStorylineEngine() === "claude"
    ? generateStorylineWithClaude
    : generateStorylineFromTemplate;
}
