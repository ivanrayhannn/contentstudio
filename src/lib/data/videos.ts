import "server-only";

import { getStoryboardForStoryline } from "@/lib/data/storyboards";
import { latestStorylineIds } from "@/lib/data/storylines";
import { sampleClips, sampleVideos } from "@/lib/mock-videos";
import type { Clip, Storyboard, Video } from "@/lib/types";

/**
 * Klip & video — masih DATA TIRUAN (`src/lib/mock-videos.ts`). Tanda tangan
 * fungsi di sini adalah kontrak untuk backend: nanti diisi dari tabel
 * `clips`/`videos` (+ job `clip`/`render`) tanpa mengubah halaman.
 */

/** Semua yang dibutuhkan halaman Generate Video untuk satu proyek. */
export interface VideoBoard {
  /** Storyboard terbaru (dari storyline terbaru) — sumber adegan. */
  storyboard: Storyboard;
  /** Klip terbaru per adegan (`sceneId` → klip). Adegan tanpa klip = belum dibuat. */
  clips: Record<string, Clip>;
  /** Video utuh terbaru proyek, atau `null` bila belum digabung. */
  video: Video | null;
}

/** Ringkasan untuk kolom pilih proyek. */
export interface VideoSummary {
  sceneCount: number;
  readyClips: number;
  failedClips: number;
  video: Video | null;
}

function clipsFor(storyboard: Storyboard): Record<string, Clip> {
  const ids = new Set(storyboard.scenes.map((s) => s.id));
  const clips: Record<string, Clip> = {};
  for (const clip of sampleClips) {
    if (!ids.has(clip.sceneId)) continue;
    const prev = clips[clip.sceneId];
    if (!prev || clip.createdAt > prev.createdAt) clips[clip.sceneId] = { ...clip };
  }
  return clips;
}

function videoFor(projectId: string): Video | null {
  const video = sampleVideos
    .filter((v) => v.projectId === projectId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  return video ? { ...video } : null;
}

/** Papan video proyek dari storyline terbarunya, atau `null` bila belum ada storyboard. */
export async function getVideoBoard(
  projectId: string,
  storylineId: string,
): Promise<VideoBoard | null> {
  const storyboard = await getStoryboardForStoryline(storylineId);
  if (!storyboard) return null;
  return { storyboard, clips: clipsFor(storyboard), video: videoFor(projectId) };
}

/** Ringkasan video tiap proyek yang sudah punya storyboard. */
export async function videoSummariesByProject(): Promise<Map<string, VideoSummary>> {
  const summaries = new Map<string, VideoSummary>();
  for (const [projectId, storylineId] of latestStorylineIds()) {
    const storyboard = await getStoryboardForStoryline(storylineId);
    if (!storyboard) continue;
    const clips = Object.values(clipsFor(storyboard));
    summaries.set(projectId, {
      sceneCount: storyboard.scenes.length,
      readyClips: clips.filter((c) => c.status === "ready").length,
      failedClips: clips.filter((c) => c.status === "failed").length,
      video: videoFor(projectId),
    });
  }
  return summaries;
}
