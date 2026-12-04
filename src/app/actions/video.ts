"use server";

import { revalidatePath } from "next/cache";

import { generateClips, mergeVideo, rerenderFailedClips } from "@/lib/data/videos";

export type RerenderActionResult =
  | { ok: true; queued: number[]; skippedIncomplete: number[] }
  | { ok: false; error: string };

const RERENDER_ERRORS = {
  not_found: "Proyek tidak ditemukan — mungkin sudah dihapus.",
  no_storyboard: "Proyek ini belum punya storyboard.",
  nothing_failed: "Tidak ada klip gagal untuk dirender ulang — mungkin sudah diantrekan.",
  all_incomplete:
    "Deskripsi visual adegan masih kosong. Lengkapi dulu di Storyboard, lalu render ulang.",
} as const;

/**
 * Tombol "Render ulang" (satu adegan) / "Render ulang semua yang gagal"
 * (`sceneIds` kosong): antrekan ulang klip yang gagal.
 */
export async function rerenderClipsAction(
  projectId: string,
  sceneIds?: string[],
): Promise<RerenderActionResult> {
  if (sceneIds !== undefined && (!Array.isArray(sceneIds) || !sceneIds.every((id) => typeof id === "string"))) {
    return { ok: false, error: "Daftar adegan tidak valid." };
  }
  const result = await rerenderFailedClips(projectId, sceneIds);
  if (!result.ok) return { ok: false, error: RERENDER_ERRORS[result.reason] };
  revalidatePath("/video");
  return { ok: true, queued: result.queued, skippedIncomplete: result.skippedIncomplete };
}

export type MergeActionResult =
  | { ok: true; version: number; reused: boolean }
  | { ok: false; error: string };

/**
 * Tombol "Gabung jadi video": gabungkan klip siap sesuai urutan storyboard
 * menjadi video utuh versi baru. Aman ditekan dua kali (memakai job yang jalan).
 */
export async function mergeVideoAction(projectId: string): Promise<MergeActionResult> {
  if (typeof projectId !== "string" || !projectId) {
    return { ok: false, error: "Proyek tidak valid." };
  }
  const result = await mergeVideo(projectId);
  if (!result.ok) {
    const error =
      result.reason === "clips_not_ready"
        ? `Baru ${result.ready} dari ${result.total} klip siap. Tunggu antrean selesai atau render ulang yang gagal.`
        : result.reason === "not_found"
          ? "Proyek tidak ditemukan — mungkin sudah dihapus."
          : "Proyek ini belum punya storyboard.";
    return { ok: false, error };
  }
  revalidatePath("/video");
  return { ok: true, version: result.video.currentVersion + 1, reused: result.reused };
}

export type GenerateActionResult =
  | { ok: true; queued: number[]; skippedIncomplete: number[] }
  | { ok: false; error: string };

/**
 * Tombol "Generate Video" / "Lanjutkan Generate": antrekan klip untuk adegan
 * yang belum punya klip; video utuh digabung otomatis setelah semua siap.
 */
export async function generateClipsAction(projectId: string): Promise<GenerateActionResult> {
  if (typeof projectId !== "string" || !projectId) {
    return { ok: false, error: "Proyek tidak valid." };
  }
  const result = await generateClips(projectId);
  if (!result.ok) {
    const error = {
      not_found: "Proyek tidak ditemukan — mungkin sudah dihapus.",
      no_storyboard: "Proyek ini belum punya storyboard.",
      nothing_to_generate: "Semua adegan sudah punya klip — tidak ada yang perlu di-generate.",
      all_incomplete: `Deskripsi visual adegan ${result.skippedIncomplete?.join(", ") ?? ""} masih kosong. Lengkapi dulu di Storyboard.`,
    }[result.reason];
    return { ok: false, error };
  }
  revalidatePath("/video");
  return { ok: true, queued: result.queued, skippedIncomplete: result.skippedIncomplete };
}
