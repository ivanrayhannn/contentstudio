"use server";

import { revalidatePath } from "next/cache";

import { setSimulateFailures, startStorylineJob } from "@/lib/data/storyline-jobs";
import {
  addBeat,
  deleteBeat,
  moveBeat,
  type NewBeatInput,
  updateBeatContent,
} from "@/lib/data/storylines";
import type { BeatLabel, StoryBeat } from "@/lib/types";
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

const BEAT_LABELS: BeatLabel[] = ["hook", "konflik", "penutup"];

export type AddBeatResult = { ok: true; beat: StoryBeat } | { ok: false; error: string };

/** Tambah poin (juga dipakai untuk "Urungkan" hapus, dengan isi & durasi lama). */
export async function addBeatAction(
  storylineId: string,
  input: NewBeatInput,
): Promise<AddBeatResult> {
  if (!BEAT_LABELS.includes(input.label)) return { ok: false, error: "Jenis babak tidak dikenal." };
  if (input.content && validateBeatContent(input.content))
    return { ok: false, error: validateBeatContent(input.content)! };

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
