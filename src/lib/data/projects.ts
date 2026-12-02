import "server-only";

import { mockJobs, mockProjects, mockStorylines } from "@/lib/mock-data";
import type { AiJob, ProjectDetail, ProjectSummary } from "@/lib/types";

/**
 * Lapisan data Ruang Cerita.
 *
 * KONTRAK untuk backend: fungsi-fungsi ini akan diganti implementasi
 * SQLite + Drizzle dengan bentuk keluaran yang sama. Untuk sekarang
 * semuanya membaca data tiruan dari `@/lib/mock-data`.
 */

function latestJobFor(projectId: string): AiJob | null {
  const jobs = mockJobs
    .filter((job) => job.projectId === projectId)
    .sort((a, b) => (b.startedAt ?? "").localeCompare(a.startedAt ?? ""));
  return jobs[0] ?? null;
}

/** Semua proyek, terbaru diperbarui di atas. */
export async function listProjects(): Promise<ProjectSummary[]> {
  return mockProjects
    .map((project) => ({
      ...project,
      beatCount:
        mockStorylines.find((s) => s.projectId === project.id)?.beats.length ?? 0,
      latestJob: latestJobFor(project.id),
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Detail satu proyek beserta storyline terbaru & job terakhirnya. */
export async function getProjectDetail(
  projectId: string,
): Promise<ProjectDetail | null> {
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
