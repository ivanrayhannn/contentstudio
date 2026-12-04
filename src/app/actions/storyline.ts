"use server";

import { revalidatePath } from "next/cache";

import { retryStorylineJob, startStorylineJob } from "@/lib/data/storyline-jobs";
import {
  addBeat,
  deleteBeat,
  moveBeat,
  type NewBeatInput,
  updateBeatContent,
} from "@/lib/data/storylines";
import type { StoryBeat } from "@/lib/types";
import {
  validateBeatContent,
  validateBeatDuration,
  validateBeatLabel,
} from "@/lib/validation/storyline";

export type GenerateStorylineResult =
  | { ok: true; jobId: string }
  | { ok: false; error: string };

/** Tombol "Buat Storyline" / "Buat Ulang" / "Coba Lagi": antrekan job storyline. */
export async function generateStorylineAction(
  projectId: string,
): Promise<GenerateStorylineResult> {
  const started = await startStorylineJob(projectId);
  if (!started) return { ok: false, error: "Proyek tidak ditemukan." };
  revalidatePath("/");
  return { ok: true, jobId: started.job.id };
}

const RETRY_ERRORS = {
  not_found: "Job tidak ditemukan — mungkin proyeknya sudah dihapus.",
  not_failed: "Job ini tidak gagal, jadi tidak perlu dicoba lagi.",
  unsupported: "Jenis job ini belum bisa dicoba lagi.",
} as const;

/** Tombol "Coba Lagi" di kartu job gagal: ulangi job storyline itu. */
export async function retryStorylineJobAction(jobId: string): Promise<GenerateStorylineResult> {
  const result = await retryStorylineJob(jobId);
  if (!result.ok) return { ok: false, error: RETRY_ERRORS[result.reason] };
  revalidatePath("/");
  return { ok: true, jobId: result.job.id };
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

export type AddBeatResult = { ok: true; beat: StoryBeat } | { ok: false; error: string };

/** Tambah poin (juga dipakai untuk "Urungkan" hapus, dengan isi & durasi lama). */
export async function addBeatAction(
  storylineId: string,
  input: NewBeatInput,
): Promise<AddBeatResult> {
  const error =
    validateBeatLabel(input.label) ??
    (input.content ? validateBeatContent(input.content) : undefined) ??
    (input.durationEstimate !== undefined ? validateBeatDuration(input.durationEstimate) : undefined);
  if (error) return { ok: false, error };

  const beat = await addBeat(storylineId, input);
  if (!beat) return { ok: false, error: "Storyline tidak ditemukan." };
  return { ok: true, beat };
}

export type DeleteBeatResult = { ok: true; beat: StoryBeat } | { ok: false; error: string };

export async function deleteBeatAction(beatId: string): Promise<DeleteBeatResult> {
  const result = await deleteBeat(beatId);
  if (result.ok) return { ok: true, beat: result.beat };
  return {
    ok: false,
    error:
      result.reason === "last_beat"
        ? "Storyline butuh minimal satu poin."
        : "Poin tidak ditemukan.",
  };
}

export async function moveBeatAction(
  beatId: string,
  direction: -1 | 1,
): Promise<{ ok: boolean }> {
  return { ok: await moveBeat(beatId, direction) };
}
