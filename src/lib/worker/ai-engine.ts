import "server-only";

import type { ModelProvider } from "@/lib/types";

/**
 * Mesin penyusun storyline yang aktif.
 *
 * - `claude`: memanggil Claude lewat Anthropic SDK.
 * - `template`: template lokal tanpa AI (bawaan saat belum ada kredensial),
 *   supaya aplikasi tetap bisa dicoba.
 *
 * Diatur dari `.env`: `STUDIO_CERITA_AI=claude|template` memaksa salah satu;
 * bila kosong, `claude` dipakai begitu `ANTHROPIC_API_KEY` (atau
 * `ANTHROPIC_AUTH_TOKEN`) terisi.
 */
export type StorylineEngine = "claude" | "template";

export function getStorylineEngine(): StorylineEngine {
  const forced = process.env.STUDIO_CERITA_AI?.trim().toLowerCase();
  if (forced === "claude" || forced === "template") return forced;
  const hasCredential =
    !!process.env.ANTHROPIC_API_KEY?.trim() || !!process.env.ANTHROPIC_AUTH_TOKEN?.trim();
  return hasCredential ? "claude" : "template";
}

/** Info mesin untuk ditampilkan di UI (tanpa rahasia apa pun). */
export interface EngineInfo {
  engine: StorylineEngine;
  /** Label singkat, mis. "Claude" atau "Template lokal". */
  label: string;
  /** Penjelasan bila mesin berbeda dari pilihan model proyek. */
  note?: string;
}

const PROVIDER_NAMES: Record<ModelProvider, string> = {
  anthropic: "Claude",
  google: "Gemini",
  openai: "OpenAI",
};

/** Mesin yang benar-benar dipakai untuk proyek dengan pilihan model tertentu. */
export function describeEngine(provider: ModelProvider): EngineInfo {
  const engine = getStorylineEngine();
  if (engine === "template") {
    return {
      engine,
      label: "Template lokal",
      note: "AI belum tersambung — storyline disusun dari template. Isi ANTHROPIC_API_KEY di .env untuk memakai Claude.",
    };
  }
  return {
    engine,
    label: "Claude",
    note:
      provider === "anthropic"
        ? undefined
        : `${PROVIDER_NAMES[provider]} belum didukung — sementara memakai Claude.`,
  };
}
