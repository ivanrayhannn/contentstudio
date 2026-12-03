import "server-only";

import { desc, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { projects } from "@/db/schema";
import { syncSimulatedJobs } from "@/lib/data/storyline-jobs";
import { mockJobs, mockSettings, mockStorylines } from "@/lib/mock-data";
import type { AiJob, Project, ProjectDetail, ProjectSummary } from "@/lib/types";
import type { NewProjectInput, StoryStyleInput } from "@/lib/validation/project";

/**
 * Lapisan data Ruang Cerita.
 *
 * Proyek sudah tersimpan di SQLite (tabel `projects`). Storyline dan job AI
 * masih dari data tiruan (`@/lib/mock-data`) sampai tugas backend berikutnya;
 * keduanya terhubung ke proyek lewat `projectId`.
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

function latestStorylineFor(projectId: string) {
  return (
    mockStorylines
      .filter((s) => s.projectId === projectId)
      .sort((a, b) => b.version - a.version)[0] ?? null
  );
}

function nowIso(): string {
  return new Date().toISOString();
}

/** Satu proyek, atau `null` bila tidak ada. */
export function findProject(projectId: string): Project | null {
  return getDb().select().from(projects).where(eq(projects.id, projectId)).get() ?? null;
}

/** Semua proyek, terbaru diperbarui di atas. */
export async function listProjects(): Promise<ProjectSummary[]> {
  syncSimulatedJobs();
  if (mockSettings.emptyWorkspace) return [];
  // Semua waktu ditulis sebagai ISO UTC, jadi urutan teks = urutan waktu.
  const rows = getDb().select().from(projects).orderBy(desc(projects.updatedAt)).all();
  return rows.map((project) => ({
    ...project,
    beatCount: latestStorylineFor(project.id)?.beats.length ?? 0,
    latestJob: latestJobFor(project.id),
  }));
}

/** Detail satu proyek beserta storyline terbaru & job terakhirnya. */
export async function getProjectDetail(
  projectId: string,
): Promise<ProjectDetail | null> {
  syncSimulatedJobs();
  const project = findProject(projectId);
  if (!project) return null;

  const storyline = latestStorylineFor(projectId);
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
 * Platform & model memakai nilai bawaan sampai pemilihnya tersedia.
 * Input harus sudah lolos `validateNewProject`.
 */
export async function createProject(input: NewProjectInput): Promise<Project> {
  const now = nowIso();
  const project = getDb()
    .insert(projects)
    .values({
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
    })
    .returning()
    .get();
  // Simulasi "ruang kosong" berakhir begitu proyek pertama dibuat.
  mockSettings.emptyWorkspace = false;
  return project;
}

export type ProjectPatch = Partial<Pick<Project, "title" | "tone" | "targetDuration" | "status">>;

/**
 * Ubah sebagian kolom proyek dan perbarui `updated_at`. Mengembalikan `null`
 * bila proyek tidak ditemukan. Nilai harus sudah divalidasi pemanggil.
 *
 * Bila tidak ada nilai yang benar-benar berubah, tidak ada yang ditulis —
 * menyimpan ulang gaya yang sama tidak membuat proyek naik ke atas daftar.
 */
export async function updateProject(
  projectId: string,
  patch: ProjectPatch,
): Promise<Project | null> {
  const current = findProject(projectId);
  if (!current) return null;

  const values: ProjectPatch = {};
  const title = patch.title?.trim();
  if (title !== undefined && title !== current.title) values.title = title;
  if (patch.tone !== undefined && patch.tone !== current.tone) values.tone = patch.tone;
  if (patch.targetDuration !== undefined && patch.targetDuration !== current.targetDuration)
    values.targetDuration = patch.targetDuration;
  if (patch.status !== undefined && patch.status !== current.status) values.status = patch.status;

  if (Object.keys(values).length === 0) return current;

  return (
    getDb()
      .update(projects)
      .set({ ...values, updatedAt: nowIso() })
      .where(eq(projects.id, projectId))
      .returning()
      .get() ?? null
  );
}

/** Ganti judul proyek. Mengembalikan `null` bila proyek tidak ditemukan. */
export function renameProject(projectId: string, title: string): Promise<Project | null> {
  return updateProject(projectId, { title });
}

/** Ubah gaya bahasa & durasi target. Mengembalikan `null` bila proyek tidak ditemukan. */
export function updateProjectStyle(
  projectId: string,
  style: StoryStyleInput,
): Promise<Project | null> {
  return updateProject(projectId, { tone: style.tone, targetDuration: style.targetDuration });
}

/** Tandai proyek baru saja diubah (mis. isi storyline disunting). */
export function touchProject(projectId: string, at = nowIso()): void {
  getDb().update(projects).set({ updatedAt: at }).where(eq(projects.id, projectId)).run();
}

/** Storyline selesai dibuat: proyek draft naik ke "Sedang dikerjakan". */
export function markStorylineGenerated(projectId: string, at: string): void {
  const project = findProject(projectId);
  if (!project) return;
  getDb()
    .update(projects)
    .set({ updatedAt: at, status: project.status === "draft" ? "in_progress" : project.status })
    .where(eq(projects.id, projectId))
    .run();
}
