"use server";

import { revalidatePath } from "next/cache";

import { startStoryboardJob } from "@/lib/data/storyboards";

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
