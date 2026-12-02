import "server-only";

import {
  mockJobs,
  mockProjects,
  mockSettings,
  mockSimulations,
  mockStorylines,
  SIM_QUEUED_MS,
  SIM_RUN_MS,
} from "@/lib/mock-data";
import { isJobActive } from "@/lib/jobs";
import type { AiJob, Project, StoryBeat, Storyline } from "@/lib/types";

/**
 * Job "Buat Storyline" versi tiruan.
 *
 * KONTRAK untuk backend: `startStorylineJob` membuat baris `ai_jobs`
 * (job_type = storyline) lalu worker mengisi progres & menyimpan storyline.
 * Di sini worker disimulasikan: status dihitung dari waktu yang berlalu
 * setiap kali data dibaca (`syncSimulatedJobs`).
 */

/** Mulai job storyline. Bila sudah ada job aktif untuk proyek itu, kembalikan job tersebut. */
export async function startStorylineJob(projectId: string): Promise<AiJob | null> {
  syncSimulatedJobs();
  const project = mockProjects.find((p) => p.id === projectId);
  if (!project) return null;

  const active = mockJobs.find(
    (j) => j.projectId === projectId && j.jobType === "storyline" && isJobActive(j),
  );
  if (active) return active;

  const now = Date.now();
  const job: AiJob = {
    id: `job_${crypto.randomUUID().slice(0, 8)}`,
    projectId,
    jobType: "storyline",
    status: "queued",
    progress: 0,
    errorMessage: null,
    tokensUsed: null,
    startedAt: new Date(now).toISOString(),
    finishedAt: null,
  };
  mockJobs.push(job);
  mockSimulations[job.id] = {
    startMs: now,
    queuedMs: SIM_QUEUED_MS,
    runMs: SIM_RUN_MS,
    ...(mockSettings.failJobs && {
      failAtProgress: 40,
      failMessage: SIMULATED_ERRORS[failCounter++ % SIMULATED_ERRORS.length],
    }),
  };
  return job;
}

/** Contoh error yang realistis dari layanan AI, dipakai bergiliran. */
const SIMULATED_ERRORS = [
  "Layanan AI tidak merespons dalam 60 detik (timeout). Coba lagi sebentar lagi.",
  "Batas kuota API tercapai. Coba lagi nanti atau ganti penyedia model.",
  "Hasil AI tidak sesuai format storyline (JSON tidak valid). Coba lagi.",
];
let failCounter = 0;

/** Pengaturan mode data tiruan. */
export async function getSimulationSettings() {
  return { ...mockSettings };
}

export async function setSimulateFailures(enabled: boolean): Promise<void> {
  mockSettings.failJobs = enabled;
}

/** Majukan semua job tiruan sesuai waktu sekarang. Dipanggil sebelum membaca data. */
export function syncSimulatedJobs(now = Date.now()): void {
  for (const [jobId, sim] of Object.entries(mockSimulations)) {
    const job = mockJobs.find((j) => j.id === jobId);
    if (!job) {
      delete mockSimulations[jobId];
      continue;
    }

    const elapsed = now - sim.startMs;
    const finished = elapsed >= sim.queuedMs + sim.runMs;
    // Dibulatkan ke kelipatan 5 supaya terasa seperti laporan progres worker.
    const progress = Math.min(95, Math.round(((elapsed - sim.queuedMs) / sim.runMs) * 20) * 5);

    if (elapsed < sim.queuedMs) {
      job.status = "queued";
      job.progress = 0;
    } else if (
      sim.failAtProgress !== undefined &&
      (finished || progress >= sim.failAtProgress)
    ) {
      job.status = "failed";
      job.progress = sim.failAtProgress;
      job.errorMessage = sim.failMessage ?? "Proses gagal.";
      job.finishedAt = new Date(now).toISOString();
      delete mockSimulations[jobId];
    } else if (!finished) {
      job.status = "running";
      job.progress = progress;
    } else {
      completeJob(job, sim.startMs + sim.queuedMs + sim.runMs);
      delete mockSimulations[jobId];
    }
  }
}

function completeJob(job: AiJob, finishedMs: number): void {
  const project = mockProjects.find((p) => p.id === job.projectId);
  job.status = "done";
  job.progress = 100;
  job.finishedAt = new Date(finishedMs).toISOString();
  if (!project) return;

  const previous = mockStorylines
    .filter((s) => s.projectId === project.id)
    .reduce((max, s) => Math.max(max, s.version), 0);
  const storyline = buildMockStoryline(project, previous + 1, job.finishedAt);
  mockStorylines.push(storyline);

  job.tokensUsed = 900 + project.idea.length * 3;
  if (project.status === "draft") project.status = "in_progress";
  project.updatedAt = job.finishedAt;
}

/** Storyline tiruan dari ide, gaya, dan durasi proyek (pengganti hasil LLM). */
function buildMockStoryline(project: Project, version: number, createdAt: string): Storyline {
  const id = `stl_${crypto.randomUUID().slice(0, 8)}`;
  const idea = project.idea.replace(/[.!?]+$/, "");
  const t = project.targetDuration;
  // Porsi durasi: hook 15%, konflik 35% + 25%, penutup sisanya.
  const hook = Math.max(3, Math.round(t * 0.15));
  const k1 = Math.round(t * 0.35);
  const k2 = Math.round(t * 0.25);
  const end = Math.max(3, t - hook - k1 - k2);

  const beats: Omit<StoryBeat, "id" | "storylineId" | "orderIndex">[] = [
    {
      label: "hook",
      content: `Buka langsung di momen paling memancing rasa ingin tahu: ${lowerFirst(idea)}. Satu kalimat, satu gambar kuat.`,
      durationEstimate: hook,
    },
    {
      label: "konflik",
      content: `Tunjukkan apa yang dipertaruhkan dan rintangan pertama yang membuat tokoh utama hampir menyerah. Nada: ${project.tone.toLowerCase()}.`,
      durationEstimate: k1,
    },
    {
      label: "konflik",
      content: "Titik balik: tokoh menemukan cara baru atau kebenaran yang mengubah cara pandangnya.",
      durationEstimate: k2,
    },
    {
      label: "penutup",
      content: "Tutup dengan hasil yang memuaskan dan satu baris yang mudah diingat — ajak penonton menebak atau membagikan.",
      durationEstimate: end,
    },
  ];

  return {
    id,
    projectId: project.id,
    title: project.title,
    summary: `${idea}. Disusun dengan gaya ${project.tone.toLowerCase()} untuk durasi sekitar ${t} detik.`,
    version,
    createdAt,
    beats: beats.map((b, i) => ({ ...b, id: `${id}_b${i + 1}`, storylineId: id, orderIndex: i })),
  };
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
