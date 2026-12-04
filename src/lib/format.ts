import type {
  BeatLabel,
  ClipStatus,
  JobStatus,
  JobType,
  ModelProvider,
  Platform,
  ProjectStatus,
  SceneStatus,
  VideoStatus,
} from "@/lib/types";

export const platformLabel: Record<Platform, string> = {
  youtube: "YouTube",
  tiktok: "TikTok",
  reels: "Reels",
};

export const projectStatusLabel: Record<ProjectStatus, string> = {
  draft: "Draft",
  in_progress: "Dikerjakan",
  completed: "Selesai",
};

export const beatLabel: Record<BeatLabel, string> = {
  hook: "Pembuka / Hook",
  konflik: "Konflik",
  penutup: "Penutup",
};

export const jobStatusLabel: Record<JobStatus, string> = {
  queued: "Menunggu",
  running: "Diproses",
  done: "Selesai",
  failed: "Gagal",
};

export const sceneStatusLabel: Record<SceneStatus, string> = {
  pending: "Belum dibuat",
  queued: "Mengantre",
  rendered: "Klip siap",
  failed: "Klip gagal",
};

export const clipStatusLabel: Record<ClipStatus, string> = {
  queued: "Mengantre",
  running: "Dibuat",
  ready: "Siap",
  failed: "Gagal",
};

export const videoStatusLabel: Record<VideoStatus, string> = {
  rendering: "Digabungkan",
  ready: "Siap ditonton",
  failed: "Gagal digabung",
};

export const jobTypeLabel: Record<JobType, string> = {
  storyline: "Storyline",
  storyboard: "Storyboard",
  clip: "Klip",
  render: "Render",
};

export const providerLabel: Record<ModelProvider, string> = {
  anthropic: "Claude",
  google: "Gemini",
  openai: "OpenAI",
};

/** "60 dtk" atau "1 mnt 5 dtk". */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} dtk`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s === 0 ? `${m} mnt` : `${m} mnt ${s} dtk`;
}

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

/** "2 Des, 08.10" — zona waktu tetap agar render server/klien sama. */
export function formatDateTime(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

/** Kode waktu "m:ss", mis. 0:08 atau 1:05. */
export function formatTimecode(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
