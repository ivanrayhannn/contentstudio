import type { Clip, Video } from "@/lib/types";

/**
 * Klip & video tiruan untuk halaman Generate Video, selama tabel `clips` dan
 * `videos` belum ada. Klip mengikuti adegan storyboard contoh "Pasar Pagi
 * Bu Tini" (`scn_p1`…`scn_p7`, lihat `mock-storyboards.ts`): tiga siap, satu
 * gagal, satu mengantre (diproses begitu server menyala), dua belum dibuat.
 * Storyboard "Resep Kopi Nenek" belum pernah di-generate.
 */

/** Lama tiruan membuat satu klip. Antrean diproses satu per satu (FIFO). */
export const MOCK_CLIP_RUN_MS = 6_000;
/** Bila simulasi gagal aktif, klip berhenti di progres ini. */
export const MOCK_CLIP_FAIL_AT = 60;

export const MOCK_CLIP_ERRORS = [
  "Layanan video tidak merespons (timeout). Coba buat ulang klip ini.",
  "Kuota layanan video habis untuk hari ini. Coba lagi nanti.",
  "Layanan video menolak prompt adegan ini. Perjelas deskripsi visual lalu buat ulang.",
];

/** Klip + data job tiruan yang tidak ikut ke halaman. */
export interface MockClip extends Clip {
  projectId: string;
  /** Diisi saat diantrekan bila simulasi "job gagal" aktif. */
  failMessage: string | null;
}

function clip(
  n: number,
  durationSeconds: number,
  status: Clip["status"],
  extra: Partial<MockClip> = {},
): MockClip {
  const at = `2026-11-14T09:0${n}:00+07:00`;
  const done = status === "ready" || status === "failed";
  return {
    id: `clp_p${n}`,
    sceneId: `scn_p${n}`,
    jobId: `job_clip_p${n}`,
    projectId: "prj_pasar",
    fileUrl: status === "ready" ? `storage/prj_pasar/clips/scn_p${n}.mp4` : null,
    // Klip tiruan tidak punya berkas video sungguhan → pemutar simulasi.
    previewUrl: null,
    durationSeconds,
    status,
    progress: status === "ready" ? 100 : 0,
    errorMessage: null,
    startedAt: done ? at : null,
    finishedAt: done ? `2026-11-14T09:0${n}:06+07:00` : null,
    createdAt: at,
    failMessage: null,
    ...extra,
  };
}

export const sampleClips: MockClip[] = [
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

interface VideoMockStore {
  clips: MockClip[];
  videos: Video[];
  failures: number;
}

const globalStore = globalThis as typeof globalThis & {
  __studioCeritaVideos?: VideoMockStore;
};

/**
 * Salinan kerja di memori proses (hilang saat server di-restart). Klip yang
 * masih mengantre di data contoh diantrekan ulang "sekarang", supaya
 * progresnya terlihat berjalan setiap kali server menyala.
 */
export const videoMockStore = (globalStore.__studioCeritaVideos ??= {
  clips: sampleClips.map((c) =>
    c.status === "queued" ? { ...c, createdAt: new Date().toISOString() } : { ...c },
  ),
  videos: structuredClone(sampleVideos),
  failures: 0,
});
