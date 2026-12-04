import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

import { platformLabel } from "@/lib/format";
import { TONE_OPTIONS } from "@/lib/story-options";
import type { BeatLabel, Project } from "@/lib/types";
import { BEAT_CONTENT_MAX } from "@/lib/validation/storyline";
import {
  GenerationError,
  type GeneratedBeat,
  type StorylineGenerator,
} from "@/lib/worker/storyline-generator";

/**
 * Penyusun storyline dengan Claude: satu permintaan Messages API dengan
 * structured outputs, menghasilkan tiga babak — pembuka (hook), konflik,
 * penutup — yang lalu diperiksa & dirapikan sebelum disimpan.
 */

export const CLAUDE_MODEL = "claude-opus-5-5";

/** Batas waktu satu permintaan; SDK mengulang otomatis hingga 2x bila gagal sementara. */
const REQUEST_TIMEOUT_MS = 120_000;

const OutlineSchema = z.object({
  title: z.string(),
  summary: z.string(),
  beats: z.array(
    z.object({
      label: z.enum(["hook", "konflik", "penutup"]),
      content: z.string(),
      durationEstimate: z.number().int(),
    }),
  ),
});

type Outline = z.infer<typeof OutlineSchema>;

const SYSTEM_PROMPT = `Kamu penulis cerita untuk video pendek vertikal (TikTok, Reels, YouTube Shorts) yang dibuat oleh kreator solo.

Susun storyline dalam tiga babak, berurutan:
1. Pembuka / hook — tepat satu poin. Momen pertama yang membuat penonton berhenti menggulir.
2. Konflik — dua atau tiga poin. Apa yang dipertaruhkan, rintangan, lalu titik balik.
3. Penutup — tepat satu poin. Resolusi yang memuaskan dan satu baris yang mudah diingat.

Aturan:
- Tulis dalam Bahasa Indonesia yang luwes, sesuai gaya bahasa yang diminta.
- Tiap poin 1–3 kalimat yang bisa langsung dibayangkan sebagai adegan, maksimal ${BEAT_CONTENT_MAX} karakter.
- durationEstimate dalam detik; jumlah semua poin sama dengan durasi target.
- title singkat (maksimal 80 karakter); summary satu atau dua kalimat inti cerita.
- Tetap setia pada ide kreator; jangan menambah tokoh atau latar yang bertentangan dengannya.`;

function buildPrompt(project: Project): string {
  const tone = TONE_OPTIONS.find((t) => t.value === project.tone);
  return [
    `Judul kerja: ${project.title}`,
    `Ide cerita: ${project.idea}`,
    `Gaya bahasa: ${project.tone}${tone ? ` (${tone.hint.toLowerCase()})` : ""}`,
    `Durasi target: ${project.targetDuration} detik`,
    `Platform: ${platformLabel[project.platform]}`,
  ].join("\n");
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  // Kredensial dibaca SDK dari lingkungan (ANTHROPIC_API_KEY dsb. di .env).
  client ??= new Anthropic({ timeout: REQUEST_TIMEOUT_MS, maxRetries: 2 });
  return client;
}

export const generateStorylineWithClaude: StorylineGenerator = async (project, options) => {
  options.onProgress(10);
  const stopTicker = startProgressTicker(options.onProgress, 15, 90);

  let response;
  try {
    response = await getClient().beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      // Bila Claude menolak karena klasifikasi keamanan, API mencoba model
      // cadangan yang sesuai dalam permintaan yang sama.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(OutlineSchema) },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildPrompt(project) }],
    });
  } catch (error) {
    throw toGenerationError(error);
  } finally {
    stopTicker();
  }

  if (response.stop_reason === "refusal") {
    throw new GenerationError(
      "AI menolak menyusun cerita dari ide ini. Ubah idenya sedikit lalu coba lagi.",
    );
  }
  if (response.stop_reason === "max_tokens") {
    throw new GenerationError("Jawaban AI terpotong sebelum selesai. Coba lagi.");
  }
  const outline = response.parsed_output;
  if (!outline) {
    throw new GenerationError("Hasil AI tidak sesuai format storyline. Coba lagi.");
  }

  options.onProgress(95);
  return {
    ...normalizeOutline(outline, project),
    tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
  };
};

/**
 * Periksa urutan tiga babak dan rapikan isinya: label urut hook → konflik →
 * penutup, teks dipotong ke batas editor, dan durasi disesuaikan agar
 * jumlahnya sama dengan durasi target.
 */
export function normalizeOutline(outline: Outline, project: Project) {
  const beats = outline.beats
    .map((b) => ({ ...b, content: b.content.trim().slice(0, BEAT_CONTENT_MAX) }))
    .filter((b) => b.content.length > 0);

  const order: Record<BeatLabel, number> = { hook: 0, konflik: 1, penutup: 2 };
  const has = (label: BeatLabel) => beats.some((b) => b.label === label);
  const sorted = beats.every((b, i) => i === 0 || order[beats[i - 1].label] <= order[b.label]);
  if (!has("hook") || !has("konflik") || !has("penutup") || !sorted) {
    throw new GenerationError(
      "Hasil AI tidak lengkap (babak pembuka, konflik, dan penutup harus ada berurutan). Coba lagi.",
    );
  }

  return {
    title: outline.title.trim().slice(0, 80) || project.title,
    summary: outline.summary.trim(),
    beats: fitDurations(beats, project.targetDuration),
  };
}

/** Skala durasi tiap babak (min. 1 detik) agar totalnya = durasi target. */
function fitDurations(beats: GeneratedBeat[], target: number): GeneratedBeat[] {
  const raw = beats.map((b) => Math.max(1, Math.round(b.durationEstimate) || 1));
  const total = raw.reduce((sum, d) => sum + d, 0);
  const scaled = raw.map((d) => Math.max(1, Math.round((d / total) * target)));
  // Selisih pembulatan masuk ke babak terpanjang.
  const diff = target - scaled.reduce((sum, d) => sum + d, 0);
  const longest = scaled.indexOf(Math.max(...scaled));
  scaled[longest] = Math.max(1, scaled[longest] + diff);
  return beats.map((b, i) => ({ ...b, durationEstimate: scaled[i] }));
}

/**
 * Satu permintaan tidak memberi progres bertahap, jadi progres diperkirakan:
 * naik perlahan mendekati `ceiling` selama menunggu jawaban.
 */
function startProgressTicker(
  onProgress: (progress: number) => void,
  start: number,
  ceiling: number,
): () => void {
  let value = start;
  onProgress(value);
  const timer = setInterval(() => {
    const next = Math.min(ceiling, Math.round((value + (ceiling - value) * 0.12) / 5) * 5);
    if (next > value) {
      value = next;
      onProgress(value);
    }
  }, 1_000);
  return () => clearInterval(timer);
}

/** Terjemahkan error SDK menjadi pesan yang bisa ditindaklanjuti kreator. */
function toGenerationError(error: unknown): GenerationError {
  if (error instanceof Anthropic.AuthenticationError) {
    return new GenerationError("API key Anthropic ditolak. Periksa ANTHROPIC_API_KEY di .env.");
  }
  if (error instanceof Anthropic.PermissionDeniedError) {
    return new GenerationError("Akun Anthropic ini tidak punya akses ke model Claude yang dipakai.");
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new GenerationError("Batas kuota API Anthropic tercapai. Coba lagi beberapa saat lagi.");
  }
  if (error instanceof Anthropic.BadRequestError) {
    console.error("[claude] permintaan ditolak", error.message);
    return new GenerationError("Permintaan ke Claude ditolak (400). Lihat log server untuk detailnya.");
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new GenerationError("Claude tidak merespons tepat waktu (timeout). Coba lagi sebentar lagi.");
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new GenerationError("Tidak bisa terhubung ke Claude. Periksa koneksi internet lalu coba lagi.");
  }
  if (error instanceof Anthropic.APIError) {
    return new GenerationError(
      `Layanan Claude sedang bermasalah (${error.status ?? "?"}). Coba lagi sebentar lagi.`,
    );
  }
  console.error("[claude] error tak terduga", error);
  return new GenerationError("Terjadi kesalahan tak terduga saat menghubungi Claude. Coba lagi.");
}
