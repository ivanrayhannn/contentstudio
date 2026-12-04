import type { Scene } from "@/lib/types";

/**
 * Aturan kelengkapan adegan — murni, dipakai di server (ringkasan) & klien (papan).
 *
 * - **Belum lengkap**: deskripsi visual kosong. Visual adalah bahan prompt
 *   gambar/klip, jadi adegan ini belum bisa dibuatkan klip.
 * - **Gagal**: klip adegan gagal dibuat (`status = failed`).
 * Narasi & teks di layar boleh kosong (adegan hening / tanpa teks).
 */
export function isSceneIncomplete(scene: Pick<Scene, "visualDescription">): boolean {
  return scene.visualDescription.trim() === "";
}

export function isSceneFailed(scene: Pick<Scene, "status">): boolean {
  return scene.status === "failed";
}

/** Adegan perlu perhatian kreator (belum lengkap atau gagal)? */
export function sceneNeedsAttention(scene: Scene): boolean {
  return isSceneIncomplete(scene) || isSceneFailed(scene);
}

export interface SceneIssueCounts {
  incomplete: number;
  failed: number;
}

export function countSceneIssues(scenes: Scene[]): SceneIssueCounts {
  return {
    incomplete: scenes.filter(isSceneIncomplete).length,
    failed: scenes.filter(isSceneFailed).length,
  };
}
