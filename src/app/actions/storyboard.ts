"use server";

import { revalidatePath } from "next/cache";

import {
  addScene,
  deleteScene,
  getStoryboardStorageStatus,
  moveScene,
  type NewSceneInput,
  startStoryboardJob,
  updateSceneDuration,
} from "@/lib/data/storyboards";
import { SCENE_STATUSES, type Scene } from "@/lib/types";
import {
  SCENE_ON_SCREEN_MAX,
  validateSceneDuration,
  validateSceneText,
} from "@/lib/validation/storyboard";

/**
 * Setiap aksi yang mengubah papan menyertakan `storageError` bila perubahan
 * berlaku tapi belum tertulis ke penyimpanan lokal (mis. disk penuh).
 */
async function storageError(): Promise<string | undefined> {
  return (await getStoryboardStorageStatus()).error ?? undefined;
}

export type GenerateStoryboardResult =
  | { ok: true; jobId: string; storageError?: string }
  | { ok: false; error: string };

const START_ERRORS = {
  not_found: "Proyek tidak ditemukan — mungkin sudah dihapus.",
  no_storyline: "Buat storyline dulu sebelum membuat storyboard.",
} as const;

/** Tombol "Buat Storyboard" / "Buat Ulang" / "Coba Lagi": antrekan job storyboard. */
export async function generateStoryboardAction(
  projectId: string,
): Promise<GenerateStoryboardResult> {
  const result = await startStoryboardJob(projectId);
  if (!result.ok) return { ok: false, error: START_ERRORS[result.reason] };
  revalidatePath("/storyboard");
  return { ok: true, jobId: result.job.id, storageError: await storageError() };
}

/**
 * Papan adegan memegang urutan & durasi terbaru secara optimistis, jadi aksi
 * sunting tidak me-revalidate; halaman disegarkan saat mode atur ditutup.
 */
export async function moveSceneAction(
  sceneId: string,
  direction: -1 | 1,
): Promise<{ ok: boolean; storageError?: string }> {
  if (direction !== -1 && direction !== 1) return { ok: false };
  const ok = await moveScene(sceneId, direction);
  return ok ? { ok, storageError: await storageError() } : { ok };
}

export type UpdateSceneResult =
  | { ok: true; storageError?: string }
  | { ok: false; error: string };

export async function updateSceneDurationAction(
  sceneId: string,
  seconds: number,
): Promise<UpdateSceneResult> {
  const error = validateSceneDuration(seconds);
  if (error) return { ok: false, error };
  const scene = await updateSceneDuration(sceneId, seconds);
  if (!scene) return { ok: false, error: "Adegan tidak ditemukan." };
  return { ok: true, storageError: await storageError() };
}

export type AddSceneResult =
  | { ok: true; scene: Scene; storageError?: string }
  | { ok: false; error: string };

/** Tambah adegan (juga dipakai "Urungkan" hapus, dengan isi lama). */
export async function addSceneAction(
  storyboardId: string,
  input: NewSceneInput,
): Promise<AddSceneResult> {
  const error =
    (Number.isInteger(input.index) ? undefined : "Posisi adegan tidak valid.") ??
    validateSceneText(input.visualDescription) ??
    validateSceneText(input.narration) ??
    validateSceneText(input.onScreenText, SCENE_ON_SCREEN_MAX) ??
    (input.durationSeconds !== undefined ? validateSceneDuration(input.durationSeconds) : undefined) ??
    (input.status === undefined || SCENE_STATUSES.includes(input.status)
      ? undefined
      : "Status adegan tidak valid.");
  if (error) return { ok: false, error };

  const scene = await addScene(storyboardId, input);
  if (!scene) return { ok: false, error: "Storyboard tidak ditemukan." };
  return { ok: true, scene, storageError: await storageError() };
}

export type DeleteSceneResult =
  | { ok: true; scene: Scene; storageError?: string }
  | { ok: false; error: string };

export async function deleteSceneAction(sceneId: string): Promise<DeleteSceneResult> {
  const result = await deleteScene(sceneId);
  if (result.ok) return { ok: true, scene: result.scene, storageError: await storageError() };
  return {
    ok: false,
    error:
      result.reason === "last_scene"
        ? "Storyboard butuh minimal satu adegan."
        : "Adegan tidak ditemukan.",
  };
}
