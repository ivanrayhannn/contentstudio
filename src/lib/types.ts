/**
 * Tipe domain Studio Cerita — mengikuti skema database di PRD (bagian 6).
 * Frontend memakai tipe ini di atas data tiruan; backend nanti mengisi
 * kontrak yang sama dari SQLite (Drizzle).
 */

export const PLATFORMS = ["youtube", "tiktok", "reels"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PROJECT_STATUSES = ["draft", "in_progress", "completed"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const BEAT_LABELS = ["hook", "konflik", "penutup"] as const;
export type BeatLabel = (typeof BEAT_LABELS)[number];

export const JOB_TYPES = ["storyline", "storyboard", "clip", "render"] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const JOB_STATUSES = ["queued", "running", "done", "failed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const SCENE_STATUSES = ["pending", "queued", "rendered", "failed"] as const;
export type SceneStatus = (typeof SCENE_STATUSES)[number];

export const CLIP_STATUSES = ["queued", "running", "ready", "failed"] as const;
export type ClipStatus = (typeof CLIP_STATUSES)[number];

export const VIDEO_STATUSES = ["rendering", "ready", "failed"] as const;
export type VideoStatus = (typeof VIDEO_STATUSES)[number];

export const MODEL_PROVIDERS = ["anthropic", "google", "openai"] as const;
export type ModelProvider = (typeof MODEL_PROVIDERS)[number];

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

/** Tabel `scenes` — satu adegan storyboard (biasanya 5–10 detik). */
export interface Scene {
  id: string;
  storyboardId: string;
  orderIndex: number;
  /** Apa yang terlihat di layar — bahan prompt gambar/video. */
  visualDescription: string;
  /** Kalimat yang diucapkan narator/tokoh. */
  narration: string;
  /** Teks yang tampil di layar (boleh kosong). */
  onScreenText: string;
  durationSeconds: number;
  /** Status klip video adegan ini (diisi di fase video). */
  status: SceneStatus;
}

/** Tabel `storyboards` — pecahan adegan dari satu versi storyline. */
export interface Storyboard {
  id: string;
  storylineId: string;
  version: number;
  createdAt: string;
  scenes: Scene[];
}

/**
 * Tabel `clips` — klip video hasil generate untuk satu adegan.
 * `progress` & `errorMessage` berasal dari job `clip` terkait (`ai_jobs`).
 */
export interface Clip {
  id: string;
  sceneId: string;
  jobId: string;
  /** Path berkas di folder media lokal; `null` sampai klip siap. */
  fileUrl: string | null;
  /**
   * URL yang bisa diputar browser (route media lokal), atau `null` bila
   * berkasnya belum bisa disajikan — pratinjau lalu memakai pemutar simulasi.
   */
  previewUrl: string | null;
  durationSeconds: number;
  status: ClipStatus;
  /** 0–100, dari job klip. */
  progress: number;
  errorMessage: string | null;
  /** Waktu job klip mulai/selesai diproses (dari `ai_jobs`). */
  startedAt: string | null;
  finishedAt: string | null;
  /** Waktu klip diantrekan — urutan antrean. */
  createdAt: string;
}

/** Tabel `videos` — video utuh hasil penggabungan klip. */
export interface Video {
  id: string;
  projectId: string;
  title: string;
  finalUrl: string | null;
  /** URL yang bisa diputar browser; `null` → pratinjau memakai pemutar simulasi. */
  previewUrl: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number;
  /** Versi hasil gabung terakhir yang berhasil (0 = belum pernah berhasil). */
  currentVersion: number;
  status: VideoStatus;
  createdAt: string;
  updatedAt: string;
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
  /** Diisi saat worker mulai memproses (null selama menunggu). */
  startedAt: string | null;
  finishedAt: string | null;
  /** Waktu job diantrekan — urutan antrean & "job terakhir". */
  createdAt: string;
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
