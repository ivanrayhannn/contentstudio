import type { Clip, Video } from "@/lib/types";

/**
 * Klip & video tiruan untuk halaman Generate Video, selama tabel `clips` dan
 * `videos` belum ada. Klip mengikuti adegan storyboard contoh "Pasar Pagi
 * Bu Tini" (`scn_p1`…`scn_p7`, lihat `mock-storyboards.ts`): tiga siap, satu
 * gagal, satu mengantre, dua belum dibuat — jadi video utuhnya belum ada.
 * Storyboard "Resep Kopi Nenek" belum pernah di-generate.
 */

function clip(
  n: number,
  durationSeconds: number,
  status: Clip["status"],
  extra: Partial<Clip> = {},
): Clip {
  return {
    id: `clp_p${n}`,
    sceneId: `scn_p${n}`,
    jobId: `job_clip_p${n}`,
    fileUrl: status === "ready" ? `storage/prj_pasar/clips/scn_p${n}.mp4` : null,
    durationSeconds,
    status,
    progress: status === "ready" ? 100 : 0,
    errorMessage: null,
    createdAt: `2026-11-14T09:0${n}:00+07:00`,
    ...extra,
  };
}

export const sampleClips: Clip[] = [
  clip(1, 6, "ready"),
  clip(2, 10, "ready"),
  clip(3, 10, "ready"),
  clip(4, 10, "failed", {
    progress: 62,
    errorMessage:
      "Layanan video menolak prompt adegan ini (konten tidak jelas). Perjelas deskripsi visual lalu buat ulang klipnya.",
  }),
  clip(5, 8, "queued"),
];

export const sampleVideos: Video[] = [];
