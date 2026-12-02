"use server";

import { revalidatePath } from "next/cache";

import { startStorylineJob } from "@/lib/data/storyline-jobs";

export type GenerateStorylineResult =
  | { ok: true; jobId: string }
  | { ok: false; error: string };

/** Tombol "Buat Storyline" / "Buat Ulang" / "Coba Lagi": antrekan job storyline. */
export async function generateStorylineAction(
  projectId: string,
): Promise<GenerateStorylineResult> {
  const job = await startStorylineJob(projectId);
  if (!job) return { ok: false, error: "Proyek tidak ditemukan." };
  revalidatePath("/");
  return { ok: true, jobId: job.id };
}
