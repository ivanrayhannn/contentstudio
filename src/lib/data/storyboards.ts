import "server-only";

import { findProject } from "@/lib/data/projects";
import {
  isStorageError,
  loadStoryboardFile,
  saveStoryboardFile,
} from "@/lib/data/storyboard-file";
import { getLatestStoryline, getStoryline, latestStorylineIds } from "@/lib/data/storylines";
import { mockSettings } from "@/lib/mock-data";
import {
  draftStoryboard,
  MOCK_STORYBOARD_ERRORS,
  MOCK_STORYBOARD_FAIL_AT,
  MOCK_STORYBOARD_QUEUE_MS,
  MOCK_STORYBOARD_RUN_MS,
  type MockStoryboardJob,
  storyboardMockStore,
} from "@/lib/mock-storyboards";
import { isJobActive } from "@/lib/jobs";
import { countSceneIssues } from "@/lib/storyboard";
import type { AiJob, Scene, SceneStatus, Storyboard } from "@/lib/types";
import { DEFAULT_SCENE_SECONDS } from "@/lib/validation/storyboard";

/**
 * Bila penulisan ke disk gagal, perubahan tetap berlaku di memori dan
 * `getStoryboardStorageStatus().error` berisi pesannya.
 *
 * Storyboard, adegan, dan job "Buat Storyboard" — masih DATA TIRUAN
 * (`src/lib/mock-storyboards.ts`), disalin ke penyimpanan lokal
 * (`data/storyboards.json`) setiap berubah. Tanda tangan fungsi di
 * sini adalah kontrak untuk backend: nanti diisi dari tabel
 * `storyboards`/`scenes`/`ai_jobs` dan worker, tanpa mengubah halaman.
 */

/** Ringkasan storyboard terbaru satu proyek, untuk daftar proyek. */
export interface StoryboardSummary {
  storyboardId: string;
  version: number;
  sceneCount: number;
  totalSeconds: number;
  /** Adegan tanpa deskripsi visual. */
  incompleteCount: number;
  /** Adegan dengan klip gagal. */
  failedCount: number;
}

/** Salinan kerja papan; dimuat dari penyimpanan lokal saat pertama dipakai. */
function state() {
  const store = storyboardMockStore;
  if (!store.loaded) {
    store.loaded = true;
    const saved = loadStoryboardFile();
    if (saved) Object.assign(store, saved);
  }
  return store;
}

/**
 * Tulis seluruh papan ke penyimpanan lokal. Tidak melempar: bila gagal,
 * perubahan tetap berlaku di memori, pesannya dicatat di `saveError`, dan
 * semuanya ikut tersimpan pada penulisan berikutnya yang berhasil.
 */
function persist(): void {
  const store = state();
  const savedAt = new Date().toISOString();
  const { storyboards, jobs, failures } = store;
  try {
    saveStoryboardFile({ storyboards, jobs, failures, savedAt });
    store.savedAt = savedAt;
    store.saveError = null;
  } catch (error) {
    store.saveError = isStorageError(error)
      ? error.message
      : "Perubahan papan belum tersimpan ke komputer.";
  }
}

export interface StoryboardStorageStatus {
  /** Waktu papan terakhir tersimpan ke komputer (`null` = belum pernah, masih data contoh). */
  savedAt: string | null;
  /** Pesan bila penyimpanan terakhir gagal. */
  error: string | null;
}

/** Keadaan penyimpanan lokal papan (untuk indikator & hasil aksi). */
export async function getStoryboardStorageStatus(): Promise<StoryboardStorageStatus> {
  const { savedAt, saveError } = state();
  return { savedAt, error: saveError };
}

function latestFor(storylineId: string): Storyboard | undefined {
  return state().storyboards
    .filter((s) => s.storylineId === storylineId)
    .sort((a, b) => b.version - a.version)[0];
}

/** Storyboard versi terbaru dari satu storyline (adegan urut), atau `null`. */
export async function getStoryboardForStoryline(storylineId: string): Promise<Storyboard | null> {
  advanceJobs();
  const storyboard = latestFor(storylineId);
  if (!storyboard) return null;
  const copy = structuredClone(storyboard);
  copy.scenes.sort((a, b) => a.orderIndex - b.orderIndex);
  return copy;
}

/** Ringkasan storyboard dari storyline terbaru tiap proyek (yang punya saja). */
export async function storyboardSummariesByProject(): Promise<Map<string, StoryboardSummary>> {
  advanceJobs();
  const summaries = new Map<string, StoryboardSummary>();
  for (const [projectId, storylineId] of latestStorylineIds()) {
    const storyboard = latestFor(storylineId);
    if (!storyboard) continue;
    const issues = countSceneIssues(storyboard.scenes);
    summaries.set(projectId, {
      storyboardId: storyboard.id,
      version: storyboard.version,
      sceneCount: storyboard.scenes.length,
      totalSeconds: storyboard.scenes.reduce((sum, s) => sum + s.durationSeconds, 0),
      incompleteCount: issues.incomplete,
      failedCount: issues.failed,
    });
  }
  return summaries;
}

/* ---------------------------------- Job ---------------------------------- */

/** Salin bagian `AiJob` saja (tanpa field internal tiruan). */
function toAiJob(job: MockStoryboardJob): AiJob {
  const { id, projectId, jobType, status, progress, errorMessage, tokensUsed } = job;
  const { startedAt, finishedAt, createdAt } = job;
  return { id, projectId, jobType, status, progress, errorMessage, tokensUsed, startedAt, finishedAt, createdAt };
}

/** Majukan status job tiruan menurut jam; simpan storyboard saat selesai. */
function advanceJobs(now = Date.now()): void {
  // Simpan hanya saat status berubah; progres dihitung ulang dari jam.
  let changed = false;
  for (const job of state().jobs) {
    if (!isJobActive(job)) continue;
    const elapsed = now - Date.parse(job.createdAt) - MOCK_STORYBOARD_QUEUE_MS;
    if (elapsed < 0) continue;

    changed ||= job.status !== "running";
    job.status = "running";
    job.startedAt ??= new Date(Date.parse(job.createdAt) + MOCK_STORYBOARD_QUEUE_MS).toISOString();
    const progress = Math.min(100, Math.floor((elapsed / MOCK_STORYBOARD_RUN_MS) * 100));

    if (job.failMessage && progress >= MOCK_STORYBOARD_FAIL_AT) {
      Object.assign(job, {
        status: "failed",
        progress: MOCK_STORYBOARD_FAIL_AT,
        errorMessage: job.failMessage,
        finishedAt: new Date(now).toISOString(),
      });
      changed = true;
      continue;
    }
    if (progress < 100) {
      job.progress = Math.max(job.progress, progress);
      continue;
    }

    const storyline = getStoryline(job.storylineId);
    if (!storyline || storyline.beats.length === 0) {
      Object.assign(job, {
        status: "failed",
        errorMessage: "Storyline sudah dihapus atau kosong, jadi tidak bisa dipecah.",
        finishedAt: new Date(now).toISOString(),
      });
      changed = true;
      continue;
    }
    const finishedAt = new Date(now).toISOString();
    const version = (latestFor(storyline.id)?.version ?? 0) + 1;
    state().storyboards.push(
      draftStoryboard(storyline, `sbd_${crypto.randomUUID().slice(0, 8)}`, version, finishedAt),
    );
    Object.assign(job, {
      status: "done",
      progress: 100,
      tokensUsed: 600 + storyline.beats.length * 180,
      finishedAt,
    });
    changed = true;
  }

  if (changed) persist();
}

/** Job "Buat Storyboard" terakhir proyek, atau `null`. */
export async function getLatestStoryboardJob(projectId: string): Promise<AiJob | null> {
  advanceJobs();
  const job = state().jobs.filter((j) => j.projectId === projectId).at(-1);
  return job ? toAiJob(job) : null;
}

/** Job storyboard terakhir tiap proyek (untuk badge di daftar proyek). */
export async function latestStoryboardJobsByProject(): Promise<Map<string, AiJob>> {
  advanceJobs();
  const map = new Map<string, AiJob>();
  for (const job of state().jobs) map.set(job.projectId, toAiJob(job));
  return map;
}

export type StartStoryboardResult =
  | { ok: true; job: AiJob; reused: boolean }
  | { ok: false; reason: "not_found" | "no_storyline" };

/**
 * Antrekan job "Buat Storyboard" dari storyline terbaru proyek. Bila sudah ada
 * job aktif untuk proyek itu, kembalikan job tersebut (tekan dua kali aman).
 */
export async function startStoryboardJob(projectId: string): Promise<StartStoryboardResult> {
  if (!findProject(projectId)) return { ok: false, reason: "not_found" };
  const storyline = getLatestStoryline(projectId);
  if (!storyline || storyline.beats.length === 0) return { ok: false, reason: "no_storyline" };

  advanceJobs();
  const active = state().jobs.find((j) => j.projectId === projectId && isJobActive(j));
  if (active) return { ok: true, job: toAiJob(active), reused: true };

  const job: MockStoryboardJob = {
    id: `job_${crypto.randomUUID().slice(0, 8)}`,
    projectId,
    jobType: "storyboard",
    status: "queued",
    progress: 0,
    errorMessage: null,
    tokensUsed: null,
    startedAt: null,
    finishedAt: null,
    createdAt: new Date().toISOString(),
    storylineId: storyline.id,
    failMessage: mockSettings.failJobs
      ? MOCK_STORYBOARD_ERRORS[state().failures++ % MOCK_STORYBOARD_ERRORS.length]
      : null,
  };
  state().jobs.push(job);
  persist();
  return { ok: true, job: toAiJob(job), reused: false };
}

/* ------------------------------ Sunting adegan ------------------------------ */

function findScene(sceneId: string): { storyboard: Storyboard; scene: Scene } | null {
  for (const storyboard of state().storyboards) {
    const scene = storyboard.scenes.find((s) => s.id === sceneId);
    if (scene) return { storyboard, scene };
  }
  return null;
}

function renumber(storyboard: Storyboard): void {
  storyboard.scenes.sort((a, b) => a.orderIndex - b.orderIndex);
  storyboard.scenes.forEach((s, i) => (s.orderIndex = i));
}

/**
 * Tukar adegan dengan tetangganya (`-1` = naik, `1` = turun). `false` bila
 * adegan tidak ada atau sudah di ujung. `order_index` tetap rapat 0..n-1.
 */
export async function moveScene(sceneId: string, direction: -1 | 1): Promise<boolean> {
  const found = findScene(sceneId);
  if (!found) return false;
  const { storyboard, scene } = found;
  renumber(storyboard);
  const neighbor = storyboard.scenes[scene.orderIndex + direction];
  if (!neighbor) return false;
  [scene.orderIndex, neighbor.orderIndex] = [neighbor.orderIndex, scene.orderIndex];
  renumber(storyboard);
  persist();
  return true;
}

/** Ubah durasi satu adegan (detik, sudah divalidasi pemanggil). */
export async function updateSceneDuration(sceneId: string, seconds: number): Promise<Scene | null> {
  const found = findScene(sceneId);
  if (!found) return null;
  found.scene.durationSeconds = seconds;
  persist();
  return { ...found.scene };
}

/** Isi adegan baru; kolom kosong memakai nilai bawaan. `index` di luar rentang = paling akhir. */
export interface NewSceneInput {
  index: number;
  visualDescription?: string;
  narration?: string;
  onScreenText?: string;
  durationSeconds?: number;
  /** Hanya untuk "Urungkan" hapus: kembalikan status klip lama. */
  status?: SceneStatus;
}

/** Sisipkan adegan di posisi `index` (adegan sesudahnya bergeser). `null` bila storyboard tidak ada. */
export async function addScene(storyboardId: string, input: NewSceneInput): Promise<Scene | null> {
  const storyboard = state().storyboards.find((s) => s.id === storyboardId);
  if (!storyboard) return null;
  renumber(storyboard);
  const index = Math.min(Math.max(0, input.index), storyboard.scenes.length);
  const scene: Scene = {
    id: `scn_${crypto.randomUUID().slice(0, 8)}`,
    storyboardId,
    orderIndex: index - 0.5,
    visualDescription: input.visualDescription?.trim() ?? "",
    narration: input.narration?.trim() ?? "",
    onScreenText: input.onScreenText?.trim() ?? "",
    durationSeconds: input.durationSeconds ?? DEFAULT_SCENE_SECONDS,
    status: input.status ?? "pending",
  };
  storyboard.scenes.push(scene);
  renumber(storyboard);
  persist();
  return { ...scene };
}

export type DeleteSceneResult =
  | { ok: true; scene: Scene }
  | { ok: false; reason: "not_found" | "last_scene" };

/** Hapus adegan. Adegan terakhir storyboard tidak bisa dihapus. */
export async function deleteScene(sceneId: string): Promise<DeleteSceneResult> {
  const found = findScene(sceneId);
  if (!found) return { ok: false, reason: "not_found" };
  const { storyboard, scene } = found;
  if (storyboard.scenes.length <= 1) return { ok: false, reason: "last_scene" };
  storyboard.scenes = storyboard.scenes.filter((s) => s.id !== sceneId);
  renumber(storyboard);
  persist();
  return { ok: true, scene: { ...scene } };
}
