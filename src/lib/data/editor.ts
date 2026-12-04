import "server-only";

import { getMergedVideo } from "@/lib/data/videos";
import { editorMockStore as store, editStateFromSegments, MUSIC_LIBRARY } from "@/lib/mock-editor";
import type { MusicTrack, Video, VideoVersion } from "@/lib/types";

/**
 * Editor video — masih DATA TIRUAN (`src/lib/mock-editor.ts`, di memori).
 * Tanda tangan fungsi di sini adalah kontrak untuk backend: nanti diisi dari
 * tabel `videos`, `video_versions` (kolom `edit_state`), dan `assets`.
 */

/** Semua yang dibutuhkan halaman Editor untuk satu proyek. */
export interface EditorBoard {
  video: Video;
  /** Semua versi video, terbaru dulu. */
  versions: VideoVersion[];
  /** Versi yang sedang dibuka di editor. */
  version: VideoVersion;
  /** Pustaka musik latar. */
  music: MusicTrack[];
  /** Video sedang digabung ulang di halaman Video. */
  rendering: boolean;
}

/**
 * Pastikan versi hasil gabung terakhir punya catatan `video_versions` (dibuat
 * dengan edit state awal dari potongan video).
 */
function ensureVersion(video: Video, segments: Parameters<typeof editStateFromSegments>[0]) {
  const exists = store.versions.some(
    (v) => v.videoId === video.id && v.versionNumber === video.currentVersion,
  );
  if (exists) return;
  const n = video.currentVersion;
  store.versions.push({
    id: `ver_${video.id}_${n}`,
    videoId: video.id,
    versionNumber: n,
    fileUrl: video.finalUrl,
    editState: editStateFromSegments(segments, `${video.id}_${n}`),
    note: n === 1 ? "Versi 1 — kasar" : `Versi ${n} — hasil gabung`,
    createdAt: video.updatedAt,
  });
}

/**
 * Papan editor proyek: video utuh + versi-versinya. `versionNumber` memilih
 * versi yang dibuka (bawaan: terbaru). `null` bila proyek belum punya video
 * yang berhasil digabung.
 */
export async function getEditorBoard(
  projectId: string,
  versionNumber?: number,
): Promise<EditorBoard | null> {
  const merged = getMergedVideo(projectId);
  if (!merged) return null;
  ensureVersion(merged.video, merged.segments);

  const versions = store.versions
    .filter((v) => v.videoId === merged.video.id)
    .sort((a, b) => b.versionNumber - a.versionNumber);
  const version = versions.find((v) => v.versionNumber === versionNumber) ?? versions[0];

  return {
    video: merged.video,
    versions: structuredClone(versions),
    version: structuredClone(version),
    music: MUSIC_LIBRARY,
    rendering: merged.rendering,
  };
}
