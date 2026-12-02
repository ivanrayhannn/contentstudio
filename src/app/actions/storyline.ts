"use server";

import { revalidatePath } from "next/cache";

import { setSimulateFailures, startStorylineJob } from "@/lib/data/storyline-jobs";
import { updateBeatContent } from "@/lib/data/storylines";
import { validateBeatContent } from "@/lib/validation/storyline";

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

/** Khusus mode data tiruan: buat job berikutnya gagal untuk menguji penanganan error. */
export async function setSimulateFailuresAction(enabled: boolean): Promise<void> {
  await setSimulateFailures(enabled);
  revalidatePath("/");
}

export type SaveBeatResult = { ok: true } | { ok: false; error: string };

/** Simpan teks satu babak (editor storyline, simpan otomatis). */
export async function updateBeatContentAction(
  beatId: string,
  content: string,
): Promise<SaveBeatResult> {
  const error = validateBeatContent(content);
  if (error) return { ok: false, error };

  const beat = await updateBeatContent(beatId, content);
  if (!beat) return { ok: false, error: "Babak tidak ditemukan." };

  // Tidak revalidatePath: editor memegang nilai terbaru; halaman disegarkan saat "Selesai".
  return { ok: true };
}
