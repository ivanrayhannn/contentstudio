import "server-only";

import { latestStorylineIds } from "@/lib/data/storylines";
import { sampleStoryboards } from "@/lib/mock-storyboards";
import type { Storyboard } from "@/lib/types";

/**
 * Storyboard & adegan — masih DATA TIRUAN (`src/lib/mock-storyboards.ts`).
 * Tanda tangan fungsi di sini adalah kontrak untuk backend: nanti diisi dari
 * tabel `storyboards`/`scenes` tanpa mengubah halaman.
 */

/** Ringkasan storyboard terbaru satu proyek, untuk daftar proyek. */
export interface StoryboardSummary {
  storyboardId: string;
  version: number;
  sceneCount: number;
  totalSeconds: number;
}

function latestFor(storylineId: string): Storyboard | undefined {
  return sampleStoryboards
    .filter((s) => s.storylineId === storylineId)
    .sort((a, b) => b.version - a.version)[0];
}

/** Storyboard versi terbaru dari satu storyline (adegan urut), atau `null`. */
export async function getStoryboardForStoryline(storylineId: string): Promise<Storyboard | null> {
  const storyboard = latestFor(storylineId);
  if (!storyboard) return null;
  const copy = structuredClone(storyboard);
  copy.scenes.sort((a, b) => a.orderIndex - b.orderIndex);
  return copy;
}

/** Ringkasan storyboard dari storyline terbaru tiap proyek (yang punya saja). */
export async function storyboardSummariesByProject(): Promise<Map<string, StoryboardSummary>> {
  const summaries = new Map<string, StoryboardSummary>();
  for (const [projectId, storylineId] of latestStorylineIds()) {
    const storyboard = latestFor(storylineId);
    if (!storyboard) continue;
    summaries.set(projectId, {
      storyboardId: storyboard.id,
      version: storyboard.version,
      sceneCount: storyboard.scenes.length,
      totalSeconds: storyboard.scenes.reduce((sum, s) => sum + s.durationSeconds, 0),
    });
  }
  return summaries;
}
