import type { AiJob, Clip, Video } from "@/lib/types";

/**
 * Klip & video tiruan untuk halaman Generate Video, selama tabel `clips` dan
 * `videos` belum ada. Mengikuti adegan storyboard contoh (`mock-storyboards.ts`):
 *
 * - "Pasar Pagi Bu Tini" (`scn_p1`…`scn_p7`): tiga siap, satu gagal, satu
 *   mengantre (diproses begitu server menyala), dua belum dibuat.
 * - "Resep Kopi Nenek" (`scn_b1`…`scn_b8`): semua klip siap, video utuh
 *   belum digabung — siap dicoba "Gabungkan Video".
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
  key: { prefix: string; projectId: string; day: string } = {
    prefix: "p",
    projectId: "prj_pasar",
    day: "2026-11-14",
  },
): MockClip {
  const at = `${key.day}T09:0${n}:00+07:00`;
  const done = status === "ready" || status === "failed";
  const scene = `scn_${key.prefix}${n}`;
  return {
    id: `clp_${key.prefix}${n}`,
    sceneId: scene,
    jobId: `job_clip_${key.prefix}${n}`,
    projectId: key.projectId,
    fileUrl: status === "ready" ? `storage/${key.projectId}/clips/${scene}.mp4` : null,
    // Klip tiruan tidak punya berkas video sungguhan → pemutar simulasi.
    previewUrl: null,
    durationSeconds,
    status,
    progress: status === "ready" ? 100 : 0,
    errorMessage: null,
    startedAt: done ? at : null,
    finishedAt: done ? `${key.day}T09:0${n}:06+07:00` : null,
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
  ...[8, 7, 8, 7, 8, 7, 8, 7].map((seconds, i) =>
    clip(i + 1, seconds, "ready", {}, { prefix: "b", projectId: "prj_barista", day: "2026-12-03" }),
  ),
];

/** Lama tiruan menggabungkan klip jadi video utuh. */
export const MOCK_RENDER_MS = 5_000;
/** Bila simulasi gagal aktif, penggabungan berhenti di progres ini. */
export const MOCK_RENDER_FAIL_AT = 70;

export const MOCK_RENDER_ERRORS = [
  "FFmpeg berhenti saat menyambung klip (berkas klip rusak). Coba gabungkan lagi.",
  "Disk penuh saat menulis video utuh. Kosongkan ruang lalu gabungkan lagi.",
];

/** Satu potongan video utuh: klip satu adegan beserta isi adegan saat digabung. */
export interface VideoSegment {
  sceneId: string;
  clipId: string;
  /** Nomor adegan (1-based) saat digabung. */
  number: number;
  durationSeconds: number;
  visualDescription: string;
  narration: string;
  onScreenText: string;
}

/** Video + data tiruan yang tidak ikut ke halaman. */
export interface MockVideo extends Video {
  /** Potongan versi terakhir yang berhasil (untuk pratinjau). */
  segments: VideoSegment[];
  /** Potongan yang sedang digabung. */
  pendingSegments: VideoSegment[];
  /** Job `render` terakhir. */
  job: AiJob;
  failMessage: string | null;
}

export const sampleVideos: MockVideo[] = [];

interface VideoMockStore {
  clips: MockClip[];
  videos: MockVideo[];
  failures: number;
  /** Proyek yang videonya digabung otomatis begitu semua klip siap. */
  autoMerge: Set<string>;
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
  // Contoh: antrean "Pasar Pagi" berjalan seperti baru ditekan "Generate Video".
  autoMerge: new Set(["prj_pasar"]),
});
// Store lama (hot reload) belum punya field ini.
videoMockStore.autoMerge ??= new Set();
