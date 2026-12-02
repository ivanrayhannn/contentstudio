import "server-only";

import { syncSimulatedJobs } from "@/lib/data/storyline-jobs";
import { mockJobs, mockProjects, mockSettings, mockStorylines } from "@/lib/mock-data";
import type { AiJob, Project, ProjectDetail, ProjectSummary } from "@/lib/types";
import type { NewProjectInput, StoryStyleInput } from "@/lib/validation/project";

/**
 * Lapisan data Ruang Cerita.
 *
 * KONTRAK untuk backend: fungsi-fungsi ini akan diganti implementasi
 * SQLite + Drizzle dengan bentuk keluaran yang sama. Untuk sekarang
 * semuanya membaca data tiruan dari `@/lib/mock-data`.
 */

/** Bandingkan waktu sebagai angka — string ISO bisa beda zona (Z vs +07:00). */
function toTime(iso: string | null): number {
  return iso ? Date.parse(iso) : 0;
}

function latestJobFor(projectId: string): AiJob | null {
  const jobs = mockJobs
    .filter((job) => job.projectId === projectId)
    .sort((a, b) => toTime(b.startedAt) - toTime(a.startedAt));
  return jobs[0] ?? null;
}

/** Semua proyek, terbaru diperbarui di atas. */
export async function listProjects(): Promise<ProjectSummary[]> {
  syncSimulatedJobs();
  if (mockSettings.emptyWorkspace) return [];
  return mockProjects
    .map((project) => ({
      ...project,
      beatCount:
        mockStorylines.find((s) => s.projectId === project.id)?.beats.length ?? 0,
      latestJob: latestJobFor(project.id),
    }))
    .sort((a, b) => toTime(b.updatedAt) - toTime(a.updatedAt));
}

/** Detail satu proyek beserta storyline terbaru & job terakhirnya. */
export async function getProjectDetail(
  projectId: string,
): Promise<ProjectDetail | null> {
  syncSimulatedJobs();
  const project = mockProjects.find((p) => p.id === projectId);
  if (!project) return null;

  const storyline =
    mockStorylines
      .filter((s) => s.projectId === projectId)
      .sort((a, b) => b.version - a.version)[0] ?? null;

  return {
    project,
    storyline: storyline
      ? {
          ...storyline,
          beats: [...storyline.beats].sort((a, b) => a.orderIndex - b.orderIndex),
        }
      : null,
    latestJob: latestJobFor(projectId),
  };
}

/**
 * Buat proyek baru dari judul, ide, gaya bahasa, dan durasi target.
 * Platform & model memakai nilai bawaan sampai pemilihnya tersedia. Data tiruan disimpan di memori
 * proses (hilang saat server di-restart).
 */
export async function createProject(input: NewProjectInput): Promise<Project> {
  const now = new Date().toISOString();
  const project: Project = {
    id: `prj_${crypto.randomUUID().slice(0, 8)}`,
    title: input.title.trim(),
    idea: input.idea.trim(),
    platform: "tiktok",
    targetDuration: input.targetDuration,
    tone: input.tone,
    status: "draft",
    modelProvider: "anthropic",
    createdAt: now,
    updatedAt: now,
  };
  mockProjects.push(project);
  // Simulasi "ruang kosong" berakhir begitu proyek pertama dibuat.
  mockSettings.emptyWorkspace = false;
  return project;
}

/** Ganti judul proyek. Mengembalikan `null` bila proyek tidak ditemukan. */
export async function renameProject(
  projectId: string,
  title: string,
): Promise<Project | null> {
  const project = mockProjects.find((p) => p.id === projectId);
  if (!project) return null;
  project.title = title.trim();
  project.updatedAt = new Date().toISOString();
  return project;
}

/** Ubah gaya bahasa & durasi target. Mengembalikan `null` bila proyek tidak ditemukan. */
export async function updateProjectStyle(
  projectId: string,
  style: StoryStyleInput,
): Promise<Project | null> {
  const project = mockProjects.find((p) => p.id === projectId);
  if (!project) return null;
  project.tone = style.tone;
  project.targetDuration = style.targetDuration;
  project.updatedAt = new Date().toISOString();
  return project;
}
