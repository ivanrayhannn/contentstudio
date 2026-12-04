import "server-only";

import { getStoryboardForStoryline } from "@/lib/data/storyboards";
import { latestStorylineIds } from "@/lib/data/storylines";
import { findProject } from "@/lib/data/projects";
import { mockSettings } from "@/lib/mock-data";
import {
  MOCK_CLIP_ERRORS,
  MOCK_CLIP_FAIL_AT,
  MOCK_CLIP_RUN_MS,
  MOCK_RENDER_ERRORS,
  MOCK_RENDER_FAIL_AT,
  MOCK_RENDER_MS,
  type MockClip,
  type MockVideo,
  type VideoSegment,
  videoMockStore as store,
} from "@/lib/mock-videos";
import { isSceneIncomplete } from "@/lib/storyboard";
import { isJobActive } from "@/lib/jobs";
import type { AiJob, Clip, Storyboard, Video } from "@/lib/types";

export type { VideoSegment };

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
  /** Video utuh proyek, atau `null` bila belum pernah digabung. */
  video: Video | null;
  /** Job `render` terakhir (progres & pesan gagal penggabungan). */
  renderJob: AiJob | null;
  /** Potongan versi video terakhir yang berhasil, untuk pratinjau. */
  videoSegments: VideoSegment[];
  /**
   * Video siap tapi klip/urutan adegan sudah berubah sejak digabung —
   * perlu digabung ulang agar sesuai storyboard.
   */
  videoStale: boolean;
  /** Video akan digabung otomatis begitu semua klip siap (dipicu "Generate Video"). */
  autoMerge: boolean;
}

/** Ringkasan untuk kolom pilih proyek. */
export interface VideoSummary {
  sceneCount: number;
  readyClips: number;
  failedClips: number;
  /** Klip mengantre/sedang dibuat. */
  activeClips: number;
  video: Video | null;
  /** Sedang digabung. */
  rendering: boolean;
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

function mockVideoFor(projectId: string): MockVideo | undefined {
  return store.videos.find((v) => v.projectId === projectId);
}

function toVideo(video: MockVideo): Video {
  const { id, projectId, title, finalUrl, previewUrl, thumbnailUrl, durationSeconds } = video;
  const { currentVersion, status, createdAt, updatedAt } = video;
  return { id, projectId, title, finalUrl, previewUrl, thumbnailUrl, durationSeconds, currentVersion, status, createdAt, updatedAt };
}

function videoFor(projectId: string): Video | null {
  const video = mockVideoFor(projectId);
  return video ? toVideo(video) : null;
}

/** Majukan job render tiruan menurut jam (penggabungan tidak ikut antrean klip). */
function advanceRenders(now = Date.now()): void {
  for (const video of store.videos) {
    const job = video.job;
    if (!isJobActive(job)) continue;
    const start = Date.parse(job.createdAt);
    const progress = Math.min(100, Math.floor(((now - start) / MOCK_RENDER_MS) * 100));
    job.status = "running";
    job.startedAt ??= job.createdAt;

    if (video.failMessage && progress >= MOCK_RENDER_FAIL_AT) {
      const finishedAt = iso(start + (MOCK_RENDER_MS * MOCK_RENDER_FAIL_AT) / 100);
      Object.assign(job, { status: "failed", progress: MOCK_RENDER_FAIL_AT, errorMessage: video.failMessage, finishedAt });
      Object.assign(video, { status: "failed", updatedAt: finishedAt });
      continue;
    }
    if (progress < 100) {
      job.progress = Math.max(job.progress, progress);
      continue;
    }

    const finishedAt = iso(start + MOCK_RENDER_MS);
    const version = video.currentVersion + 1;
    Object.assign(job, { status: "done", progress: 100, finishedAt });
    Object.assign(video, {
      status: "ready",
      currentVersion: version,
      segments: video.pendingSegments,
      pendingSegments: [],
      durationSeconds: video.pendingSegments.reduce((sum, s) => sum + s.durationSeconds, 0),
      finalUrl: `storage/${video.projectId}/videos/v${version}.mp4`,
      thumbnailUrl: `storage/${video.projectId}/videos/v${version}.jpg`,
      updatedAt: finishedAt,
    });
  }
}

/** Potongan video dari storyboard + klip siap saat ini (urut adegan). */
function segmentsFor(storyboard: Storyboard, clips: Record<string, Clip>): VideoSegment[] {
  return storyboard.scenes.map((scene) => {
    const clip = clips[scene.id];
    return {
      sceneId: scene.id,
      clipId: clip?.id ?? "",
      number: scene.orderIndex + 1,
      durationSeconds: clip?.durationSeconds ?? scene.durationSeconds,
      visualDescription: scene.visualDescription,
      narration: scene.narration,
      onScreenText: scene.onScreenText,
    };
  });
}

/**
 * Mulai job render tiruan untuk proyek (membuat video atau versi baru).
 * `at` = waktu mulai; penggabungan otomatis memakai waktu klip terakhir
 * selesai supaya progresnya sesuai jam walau halaman tidak sedang dibuka.
 */
function startRender(
  projectId: string,
  title: string,
  storyboard: Storyboard,
  clips: Record<string, Clip>,
  atMs: number,
): MockVideo {
  const at = iso(atMs);
  const id = crypto.randomUUID().slice(0, 8);
  const job: AiJob = {
    id: `job_${id}`,
    projectId,
    jobType: "render",
    status: "queued",
    progress: 0,
    errorMessage: null,
    tokensUsed: null,
    startedAt: null,
    finishedAt: null,
    createdAt: at,
  };
  const failMessage = mockSettings.failJobs
    ? MOCK_RENDER_ERRORS[store.failures++ % MOCK_RENDER_ERRORS.length]
    : null;
  const pendingSegments = segmentsFor(storyboard, clips);

  const existing = mockVideoFor(projectId);
  if (existing) {
    Object.assign(existing, { status: "rendering", pendingSegments, job, failMessage, updatedAt: at });
    return existing;
  }
  const video: MockVideo = {
    id: `vid_${id}`,
    projectId,
    title,
    finalUrl: null,
    previewUrl: null,
    thumbnailUrl: null,
    durationSeconds: 0,
    currentVersion: 0,
    status: "rendering",
    createdAt: at,
    updatedAt: at,
    segments: [],
    pendingSegments,
    job,
    failMessage,
  };
  store.videos.push(video);
  return video;
}

/**
 * Penggabungan otomatis: bila proyek ditandai `autoMerge` dan semua adegannya
 * sudah punya klip siap, mulai render (sekali) lalu lepas tandanya. Klip gagal
 * membuat tanda tetap ada — begitu dirender ulang dan siap, video tetap
 * digabung otomatis.
 */
function maybeAutoMerge(projectId: string, storyboard: Storyboard, now: number): void {
  if (!store.autoMerge.has(projectId)) return;
  const clips = clipsFor(storyboard);
  const scenes = storyboard.scenes;
  if (scenes.length === 0 || !scenes.every((s) => clips[s.id]?.status === "ready")) return;
  store.autoMerge.delete(projectId);
  if (isJobActive(mockVideoFor(projectId)?.job)) return;
  const lastDone = Math.max(...scenes.map((s) => Date.parse(clips[s.id].finishedAt ?? "") || 0));
  const title = findProject(projectId)?.title ?? "Video";
  startRender(projectId, title, storyboard, clips, Math.min(now, lastDone || now));
  advanceRenders(now);
}

/** Papan video proyek dari storyline terbarunya, atau `null` bila belum ada storyboard. */
export async function getVideoBoard(
  projectId: string,
  storylineId: string,
): Promise<VideoBoard | null> {
  const now = Date.now();
  const plan = advanceClips(now);
  advanceRenders(now);
  const storyboard = await getStoryboardForStoryline(storylineId);
  if (!storyboard) return null;
  maybeAutoMerge(projectId, storyboard, now);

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

  const mock = mockVideoFor(projectId);
  const current = segmentsFor(storyboard, clips);
  const videoStale =
    !!mock &&
    mock.currentVersion > 0 &&
    (mock.segments.length !== current.length ||
      mock.segments.some(
        (seg, i) =>
          seg.clipId !== current[i].clipId ||
          seg.onScreenText !== current[i].onScreenText ||
          seg.narration !== current[i].narration,
      ));

  return {
    storyboard,
    clips,
    schedule,
    video: videoFor(projectId),
    renderJob: mock ? { ...mock.job } : null,
    videoSegments: mock ? structuredClone(mock.segments) : [],
    videoStale,
    autoMerge: store.autoMerge.has(projectId),
  };
}

/** Ringkasan video tiap proyek yang sudah punya storyboard. */
export async function videoSummariesByProject(): Promise<Map<string, VideoSummary>> {
  const now = Date.now();
  advanceClips(now);
  advanceRenders(now);
  const summaries = new Map<string, VideoSummary>();
  for (const [projectId, storylineId] of latestStorylineIds()) {
    const storyboard = await getStoryboardForStoryline(storylineId);
    if (!storyboard) continue;
    maybeAutoMerge(projectId, storyboard, now);
    const clips = Object.values(clipsFor(storyboard));
    summaries.set(projectId, {
      sceneCount: storyboard.scenes.length,
      readyClips: clips.filter((c) => c.status === "ready").length,
      failedClips: clips.filter((c) => c.status === "failed").length,
      activeClips: clips.filter(isActive).length,
      video: videoFor(projectId),
      rendering: isJobActive(mockVideoFor(projectId)?.job),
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

  queueClips(projectId, ready);
  return { ok: true, queued: ready.map((s) => s.orderIndex + 1), skippedIncomplete };
}

/** Antrekan klip baru untuk adegan-adegan ini, urut sesuai urutan adegan. */
function queueClips(projectId: string, scenes: Storyboard["scenes"]): void {
  const base = Date.now();
  scenes.forEach((scene, i) => {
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
}

/* ----------------------------- Generate video ----------------------------- */

export type GenerateResult =
  | {
      ok: true;
      /** Nomor adegan yang baru diantrekan. */
      queued: number[];
      /** Adegan yang dilewati karena deskripsi visualnya kosong. */
      skippedIncomplete: number[];
    }
  | {
      ok: false;
      reason: "not_found" | "no_storyboard" | "nothing_to_generate" | "all_incomplete";
      skippedIncomplete?: number[];
    };

/**
 * Tombol "Generate Video": antrekan klip untuk setiap adegan yang belum punya
 * klip (adegan dengan deskripsi visual kosong dilewati), lalu tandai proyek
 * agar video utuh digabung otomatis begitu semua klip siap. Klip yang sudah
 * ada (siap/berjalan/gagal) tidak disentuh, jadi menekan dua kali aman.
 */
export async function generateClips(projectId: string): Promise<GenerateResult> {
  if (!findProject(projectId)) return { ok: false, reason: "not_found" };
  const storylineId = latestStorylineIds().get(projectId);
  const storyboard = storylineId ? await getStoryboardForStoryline(storylineId) : null;
  if (!storyboard) return { ok: false, reason: "no_storyboard" };

  advanceClips();
  const latest = clipsFor(storyboard);
  const missing = storyboard.scenes.filter((s) => !latest[s.id]);
  if (missing.length === 0) return { ok: false, reason: "nothing_to_generate" };

  const ready = missing.filter((s) => !isSceneIncomplete(s));
  const skippedIncomplete = missing.filter(isSceneIncomplete).map((s) => s.orderIndex + 1);
  if (ready.length === 0) return { ok: false, reason: "all_incomplete", skippedIncomplete };

  queueClips(projectId, ready);
  store.autoMerge.add(projectId);
  return { ok: true, queued: ready.map((s) => s.orderIndex + 1), skippedIncomplete };
}

/* ------------------------------ Gabung video ------------------------------ */

export type MergeResult =
  | { ok: true; video: Video; reused: boolean }
  | {
      ok: false;
      reason: "not_found" | "no_storyboard" | "clips_not_ready";
      ready?: number;
      total?: number;
    };

/**
 * Gabungkan semua klip siap jadi video utuh (versi baru), sesuai urutan
 * storyboard. Butuh semua adegan punya klip siap. Bila penggabungan sedang
 * berjalan, kembalikan yang itu (tekan dua kali aman). Versi lama tetap bisa
 * diputar sampai versi baru selesai.
 */
export async function mergeVideo(projectId: string): Promise<MergeResult> {
  const project = findProject(projectId);
  if (!project) return { ok: false, reason: "not_found" };
  const storylineId = latestStorylineIds().get(projectId);
  const storyboard = storylineId ? await getStoryboardForStoryline(storylineId) : null;
  if (!storyboard) return { ok: false, reason: "no_storyboard" };

  const now = Date.now();
  advanceClips(now);
  advanceRenders(now);

  const existing = mockVideoFor(projectId);
  if (existing && isJobActive(existing.job)) {
    return { ok: true, video: toVideo(existing), reused: true };
  }

  const clips = clipsFor(storyboard);
  const ready = storyboard.scenes.filter((s) => clips[s.id]?.status === "ready").length;
  if (ready < storyboard.scenes.length) {
    return { ok: false, reason: "clips_not_ready", ready, total: storyboard.scenes.length };
  }

  store.autoMerge.delete(projectId);
  const video = startRender(projectId, project.title, storyboard, clips, now);
  return { ok: true, video: toVideo(video), reused: false };
}

/* -------------------------------- Untuk Editor -------------------------------- */

/**
 * Video utuh terakhir yang berhasil digabung beserta potongannya (bahan awal
 * editor). `null` bila proyek belum pernah punya video yang berhasil.
 */
export function getMergedVideo(
  projectId: string,
): { video: Video; segments: VideoSegment[]; rendering: boolean } | null {
  const now = Date.now();
  advanceClips(now);
  advanceRenders(now);
  const mock = mockVideoFor(projectId);
  if (!mock || mock.currentVersion === 0) return null;
  return {
    video: toVideo(mock),
    segments: structuredClone(mock.segments),
    rendering: isJobActive(mock.job),
  };
}
