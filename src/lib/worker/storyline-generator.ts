import "server-only";

import type { BeatLabel, Project } from "@/lib/types";

/**
 * Penyusun storyline.
 *
 * Saat ini memakai TEMPLATE lokal (belum memanggil LLM): hasilnya dibentuk
 * dari ide, gaya, dan durasi proyek, dengan jeda bertahap agar alur status
 * job (Menunggu → Diproses x% → Selesai/Gagal) sama dengan versi LLM nanti.
 * Penggantinya cukup mematuhi `StorylineGenerator`.
 */

export interface GeneratedBeat {
  label: BeatLabel;
  content: string;
  durationEstimate: number;
}

export interface GeneratedStoryline {
  title: string;
  summary: string;
  beats: GeneratedBeat[];
  tokensUsed: number;
}

export interface GenerateOptions {
  /** Laporkan progres 0–100 (dipanggil beberapa kali). */
  onProgress: (progress: number) => void;
  /** Mode data tiruan "Simulasikan job gagal": gagal di progres ini. */
  failAtProgress?: number;
  failMessage?: string;
}

export type StorylineGenerator = (
  project: Project,
  options: GenerateOptions,
) => Promise<GeneratedStoryline>;

/** Tahap progres yang dilaporkan dan jeda antartahap. */
const STEPS = [10, 25, 40, 55, 70, 85, 95];
const STEP_MS = 800;

/** Contoh error yang realistis dari layanan AI, dipakai bergiliran saat simulasi gagal. */
export const SIMULATED_ERRORS = [
  "Layanan AI tidak merespons dalam 60 detik (timeout). Coba lagi sebentar lagi.",
  "Batas kuota API tercapai. Coba lagi nanti atau ganti penyedia model.",
  "Hasil AI tidak sesuai format storyline (JSON tidak valid). Coba lagi.",
];

/** Error yang pesannya aman & berguna untuk ditampilkan ke kreator. */
export class GenerationError extends Error {
  override name = "GenerationError";
}

/**
 * Cek lewat `name`, bukan `instanceof`: Next.js bisa memuat modul ini di dua
 * bundle (action & halaman), sehingga kelasnya bisa berbeda objek.
 */
export function isGenerationError(error: unknown): error is GenerationError {
  return error instanceof Error && error.name === "GenerationError";
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const generateStorylineFromTemplate: StorylineGenerator = async (project, options) => {
  for (const step of STEPS) {
    await wait(STEP_MS);
    if (options.failAtProgress !== undefined && step >= options.failAtProgress) {
      options.onProgress(options.failAtProgress);
      throw new GenerationError(options.failMessage ?? "Proses gagal.");
    }
    options.onProgress(step);
  }
  return buildFromTemplate(project);
};

function buildFromTemplate(project: Project): GeneratedStoryline {
  const idea = project.idea.replace(/[.!?]+$/, "");
  const t = project.targetDuration;
  // Porsi durasi: hook 15%, konflik 35% + 25%, penutup sisanya.
  const hook = Math.max(3, Math.round(t * 0.15));
  const k1 = Math.round(t * 0.35);
  const k2 = Math.round(t * 0.25);
  const end = Math.max(3, t - hook - k1 - k2);

  return {
    title: project.title,
    summary: `${idea}. Disusun dengan gaya ${project.tone.toLowerCase()} untuk durasi sekitar ${t} detik.`,
    tokensUsed: 900 + project.idea.length * 3,
    beats: [
      {
        label: "hook",
        content: `Buka langsung di momen paling memancing rasa ingin tahu: ${lowerFirst(idea)}. Satu kalimat, satu gambar kuat.`,
        durationEstimate: hook,
      },
      {
        label: "konflik",
        content: `Tunjukkan apa yang dipertaruhkan dan rintangan pertama yang membuat tokoh utama hampir menyerah. Nada: ${project.tone.toLowerCase()}.`,
        durationEstimate: k1,
      },
      {
        label: "konflik",
        content: "Titik balik: tokoh menemukan cara baru atau kebenaran yang mengubah cara pandangnya.",
        durationEstimate: k2,
      },
      {
        label: "penutup",
        content:
          "Tutup dengan hasil yang memuaskan dan satu baris yang mudah diingat — ajak penonton menebak atau membagikan.",
        durationEstimate: end,
      },
    ],
  };
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
