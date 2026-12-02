/**
 * Tipe domain Studio Cerita — mengikuti skema database di PRD (bagian 6).
 * Frontend memakai tipe ini di atas data tiruan; backend nanti mengisi
 * kontrak yang sama dari SQLite (Drizzle).
 */

export type Platform = "youtube" | "tiktok" | "reels";

export type ProjectStatus = "draft" | "in_progress" | "completed";

export type BeatLabel = "hook" | "konflik" | "penutup";

export type JobType = "storyline" | "storyboard" | "clip" | "render";

export type JobStatus = "queued" | "running" | "done" | "failed";

export type ModelProvider = "anthropic" | "google" | "openai";

/** Tabel `projects` — wadah satu ide/cerita. */
export interface Project {
  id: string;
  title: string;
  idea: string;
  platform: Platform;
  /** Durasi target dalam detik (mis. 30 / 60). */
  targetDuration: number;
  tone: string;
  status: ProjectStatus;
  /** Penyedia model teks yang terakhir dipilih untuk proyek ini. */
  modelProvider: ModelProvider;
  createdAt: string;
  updatedAt: string;
}

/** Tabel `story_beats` — babak/poin dalam storyline. */
export interface StoryBeat {
  id: string;
  storylineId: string;
  orderIndex: number;
  label: BeatLabel;
  content: string;
  /** Perkiraan durasi babak dalam detik. */
  durationEstimate: number;
}

/** Tabel `storylines` — hasil storyline per proyek. */
export interface Storyline {
  id: string;
  projectId: string;
  title: string;
  summary: string;
  version: number;
  createdAt: string;
  beats: StoryBeat[];
}

/** Tabel `ai_jobs` — catatan setiap proses AI/render. */
export interface AiJob {
  id: string;
  projectId: string;
  jobType: JobType;
  status: JobStatus;
  /** 0–100 */
  progress: number;
  errorMessage: string | null;
  tokensUsed: number | null;
  startedAt: string | null;
  finishedAt: string | null;
}

/** Baris ringkas untuk daftar proyek di Ruang Cerita. */
export interface ProjectSummary extends Project {
  beatCount: number;
  latestJob: AiJob | null;
}

/** Detail lengkap satu proyek untuk panel Ruang Cerita. */
export interface ProjectDetail {
  project: Project;
  storyline: Storyline | null;
  latestJob: AiJob | null;
}
