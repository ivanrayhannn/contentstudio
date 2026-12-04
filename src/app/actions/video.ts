"use server";

import { revalidatePath } from "next/cache";

import { rerenderFailedClips } from "@/lib/data/videos";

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
