/**
 * Pilihan gaya bahasa & durasi target untuk penyusunan storyline.
 * Nilai `tone` disimpan apa adanya di kolom `projects.tone`.
 */

export const TONE_OPTIONS = [
  { value: "Santai", hint: "Ngobrol, ringan, mudah diikuti" },
  { value: "Hangat & nostalgia", hint: "Lembut, penuh kenangan" },
  { value: "Haru", hint: "Menyentuh, emosional" },
  { value: "Kocak", hint: "Lucu, punchline cepat" },
  { value: "Inspiratif", hint: "Membangun semangat" },
  { value: "Misteri", hint: "Penasaran sampai akhir" },
  { value: "Dokumenter", hint: "Faktual, bertutur" },
] as const;

export type Tone = (typeof TONE_OPTIONS)[number]["value"];

export const DEFAULT_TONE: Tone = "Santai";

/** Durasi target dalam detik. */
export const DURATION_OPTIONS = [15, 30, 60, 90] as const;

export type TargetDuration = (typeof DURATION_OPTIONS)[number];

export const DEFAULT_DURATION: TargetDuration = 60;

export function isTone(value: string): value is Tone {
  return TONE_OPTIONS.some((t) => t.value === value);
}

export function isTargetDuration(value: number): value is TargetDuration {
  return (DURATION_OPTIONS as readonly number[]).includes(value);
}
