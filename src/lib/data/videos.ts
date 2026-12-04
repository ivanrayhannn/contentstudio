import "server-only";

import { getStoryboardForStoryline } from "@/lib/data/storyboards";
import { latestStorylineIds } from "@/lib/data/storylines";
import { findProject } from "@/lib/data/projects";
import { mockSettings } from "@/lib/mock-data";
import {
  MOCK_CLIP_ERRORS,
  MOCK_CLIP_FAIL_AT,
  MOCK_CLIP_RUN_MS,
  type MockClip,
  videoMockStore as store,
} from "@/lib/mock-videos";
import { isSceneIncomplete } from "@/lib/storyboard";
import type { Clip, Storyboard, Video } from "@/lib/types";

/**
 * Klip & video — masih DATA TIRUAN (`src/lib/mock-videos.ts`, di memori).
 * Klip dibuat satu per satu (antrean FIFO, seperti worker lokal); progres
 * dihitung dari jam saat dibaca. Tanda tangan fungsi di sini adalah kontrak
 * untuk backend: nanti diisi dari tabel `clips`/`videos` + job `clip`/`render`.
 */

/** Perkiraan waktu satu klip dalam antrean. */
export interface ClipSchedule {
  /** Urutan di antrean (1 = berikutnya). `null` bila tidak mengantre. */
  queuePosition: number | null;
  /** Perkiraan detik sampai mulai dibuat (klip mengantre). */
  startsInSeconds: number | null;
  /** Perkiraan detik sampai selesai (klip mengantre atau sedang dibuat). */
  remainingSeconds: number | null;
}

/** Semua yang dibutuhkan halaman Generate Video untuk satu proyek. */
export interface VideoBoard {
  /** Storyboard terbaru (dari storyline terbaru) — sumber adegan. */
  storyboard: Storyboard;
  /** Klip terbaru per adegan (`sceneId` → klip). Adegan tanpa klip = belum dibuat. */
  clips: Record<string, Clip>;
  /** Perkiraan antrean per adegan, untuk klip yang mengantre/sedang dibuat. */
  schedule: Record<string, ClipSchedule>;
  /** Video utuh terbaru proyek, atau `null` bila belum digabung. */
  video: Video | null;
}

/** Ringkasan untuk kolom pilih proyek. */
export interface VideoSummary {
  sceneCount: number;
  readyClips: number;
  failedClips: number;
  /** Klip mengantre/sedang dibuat. */
  activeClips: number;
  video: Video | null;
}

const isActive = (c: Clip) => c.status === "queued" || c.status === "running";

const iso = (ms: number) => new Date(ms).toISOString();

/**
 * Majukan antrean klip menurut jam. Satu klip dibuat pada satu waktu; klip
 * berikutnya mulai saat yang sebelumnya selesai. Mengembalikan perkiraan
 * waktu mulai/selesai tiap klip aktif (untuk tampilan antrean).
 */
function advanceClips(now = Date.now()): Map<string, { startsAt: number; endsAt: number }> {
  const plan = new Map<string, { startsAt: number; endsAt: number }>();
  // Worker bebas setelah klip terakhir yang selesai.
  let free = Math.max(
    0,
    ...store.clips.filter((c) => c.finishedAt && !isActive(c)).map((c) => Date.parse(c.finishedAt!)),
  );

  const queue = store.clips
    .filter(isActive)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  for (const clip of queue) {
    const start = clip.startedAt
      ? Date.parse(clip.startedAt)
      : Math.max(free, Date.parse(clip.createdAt));
    const failAt = clip.failMessage ? start + (MOCK_CLIP_RUN_MS * MOCK_CLIP_FAIL_AT) / 100 : null;
    const end = failAt ?? start + MOCK_CLIP_RUN_MS;

    if (now < start) {
      plan.set(clip.id, { startsAt: start, endsAt: start + MOCK_CLIP_RUN_MS });
      free = start + MOCK_CLIP_RUN_MS;
      continue;
    }

    clip.startedAt ??= iso(start);
    if (now >= end) {
      Object.assign(clip, failAt
        ? { status: "failed", progress: MOCK_CLIP_FAIL_AT, errorMessage: clip.failMessage, finishedAt: iso(end) }
        : {
            status: "ready",
            progress: 100,
            fileUrl: `storage/${clip.projectId}/clips/${clip.sceneId}.mp4`,
            finishedAt: iso(end),
          });
      free = end;
      continue;
    }

    clip.status = "running";
    clip.progress = Math.max(clip.progress, Math.floor(((now - start) / MOCK_CLIP_RUN_MS) * 100));
    plan.set(clip.id, { startsAt: start, endsAt: start + MOCK_CLIP_RUN_MS });
    free = start + MOCK_CLIP_RUN_MS;
  }
  return plan;
}

function toClip(clip: MockClip): Clip {
  const { projectId: _p, failMessage: _f, ...rest } = clip;
  void _p;
  void _f;
  return rest;
}

function clipsFor(storyboard: Storyboard): Record<string, Clip> {
  const ids = new Set(storyboard.scenes.map((s) => s.id));
  const clips: Record<string, Clip> = {};
  for (const clip of store.clips) {
    if (!ids.has(clip.sceneId)) continue;
    const prev = clips[clip.sceneId];
    if (!prev || clip.createdAt > prev.createdAt) clips[clip.sceneId] = toClip(clip);
  }
  return clips;
}

function videoFor(projectId: string): Video | null {
  const video = store.videos
    .filter((v) => v.projectId === projectId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  return video ? { ...video } : null;
}

/** Papan video proyek dari storyline terbarunya, atau `null` bila belum ada storyboard. */
export async function getVideoBoard(
  projectId: string,
  storylineId: string,
): Promise<VideoBoard | null> {
  const now = Date.now();
  const plan = advanceClips(now);
  const storyboard = await getStoryboardForStoryline(storylineId);
  if (!storyboard) return null;

  const clips = clipsFor(storyboard);
  // Posisi antrean dihitung dari seluruh antrean (semua proyek), bukan hanya proyek ini.
  const waiting = store.clips
    .filter((c) => c.status === "queued")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((c) => c.id);

  const schedule: Record<string, ClipSchedule> = {};
  for (const [sceneId, clip] of Object.entries(clips)) {
    const slot = plan.get(clip.id);
    if (!slot) continue;
    const position = waiting.indexOf(clip.id);
    schedule[sceneId] = {
      queuePosition: position >= 0 ? position + 1 : null,
      startsInSeconds: clip.status === "queued" ? Math.max(0, Math.ceil((slot.startsAt - now) / 1000)) : null,
      remainingSeconds: Math.max(0, Math.ceil((slot.endsAt - now) / 1000)),
    };
  }

  return { storyboard, clips, schedule, video: videoFor(projectId) };
}

/** Ringkasan video tiap proyek yang sudah punya storyboard. */
export async function videoSummariesByProject(): Promise<Map<string, VideoSummary>> {
  advanceClips();
  const summaries = new Map<string, VideoSummary>();
  for (const [projectId, storylineId] of latestStorylineIds()) {
    const storyboard = await getStoryboardForStoryline(storylineId);
    if (!storyboard) continue;
    const clips = Object.values(clipsFor(storyboard));
    summaries.set(projectId, {
      sceneCount: storyboard.scenes.length,
      readyClips: clips.filter((c) => c.status === "ready").length,
      failedClips: clips.filter((c) => c.status === "failed").length,
      activeClips: clips.filter(isActive).length,
      video: videoFor(projectId),
    });
  }
  return summaries;
}

/* ------------------------------ Render ulang ------------------------------ */

export type RerenderResult =
  | {
      ok: true;
      /** Nomor adegan yang baru diantrekan. */
      queued: number[];
      /** Adegan yang dilewati karena deskripsi visualnya kosong. */
      skippedIncomplete: number[];
    }
  | { ok: false; reason: "not_found" | "no_storyboard" | "nothing_failed" | "all_incomplete" };

/**
 * Antrekan ulang klip yang gagal. Tanpa `sceneIds`: semua klip gagal proyek.
 * Hanya adegan yang klip terakhirnya gagal yang diproses, jadi menekan dua
 * kali tidak menggandakan antrean (klip baru sudah mengantre, bukan gagal).
 * Klip gagal lama tetap tersimpan sebagai riwayat.
 */
export async function rerenderFailedClips(
  projectId: string,
  sceneIds?: string[],
): Promise<RerenderResult> {
  if (!findProject(projectId)) return { ok: false, reason: "not_found" };
  const storylineId = latestStorylineIds().get(projectId);
  const storyboard = storylineId ? await getStoryboardForStoryline(storylineId) : null;
  if (!storyboard) return { ok: false, reason: "no_storyboard" };

  advanceClips();
  const latest = clipsFor(storyboard);
  const wanted = sceneIds ? new Set(sceneIds) : null;
  const failedScenes = storyboard.scenes.filter(
    (s) => latest[s.id]?.status === "failed" && (!wanted || wanted.has(s.id)),
  );
  if (failedScenes.length === 0) return { ok: false, reason: "nothing_failed" };

  const ready = failedScenes.filter((s) => !isSceneIncomplete(s));
  const skippedIncomplete = failedScenes.filter(isSceneIncomplete).map((s) => s.orderIndex + 1);
  if (ready.length === 0) return { ok: false, reason: "all_incomplete" };

  const base = Date.now();
  ready.forEach((scene, i) => {
    const id = crypto.randomUUID().slice(0, 8);
    store.clips.push({
      id: `clp_${id}`,
      sceneId: scene.id,
      jobId: `job_${id}`,
      projectId,
      fileUrl: null,
      previewUrl: null,
      durationSeconds: scene.durationSeconds,
      status: "queued",
      progress: 0,
      errorMessage: null,
      startedAt: null,
      finishedAt: null,
      // Selisih 1 md menjaga urutan antrean sesuai urutan adegan.
      createdAt: iso(base + i),
      failMessage: mockSettings.failJobs
        ? MOCK_CLIP_ERRORS[store.failures++ % MOCK_CLIP_ERRORS.length]
        : null,
    });
  });

  return { ok: true, queued: ready.map((s) => s.orderIndex + 1), skippedIncomplete };
}
