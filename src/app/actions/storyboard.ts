"use server";

import { revalidatePath } from "next/cache";

import { moveScene, startStoryboardJob, updateSceneDuration } from "@/lib/data/storyboards";
import { validateSceneDuration } from "@/lib/validation/storyboard";

export type GenerateStoryboardResult =
  | { ok: true; jobId: string }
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
  return { ok: true, jobId: result.job.id };
}

/**
 * Papan adegan memegang urutan & durasi terbaru secara optimistis, jadi aksi
 * sunting tidak me-revalidate; halaman disegarkan saat mode atur ditutup.
 */
export async function moveSceneAction(
  sceneId: string,
  direction: -1 | 1,
): Promise<{ ok: boolean }> {
  if (direction !== -1 && direction !== 1) return { ok: false };
  return { ok: await moveScene(sceneId, direction) };
}

export type UpdateSceneResult = { ok: true } | { ok: false; error: string };

export async function updateSceneDurationAction(
  sceneId: string,
  seconds: number,
): Promise<UpdateSceneResult> {
  const error = validateSceneDuration(seconds);
  if (error) return { ok: false, error };
  const scene = await updateSceneDuration(sceneId, seconds);
  if (!scene) return { ok: false, error: "Adegan tidak ditemukan." };
  return { ok: true };
}
