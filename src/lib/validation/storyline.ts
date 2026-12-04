/** Aturan validasi teks storyline — dipakai bersama oleh editor (klien) dan action (server). */

export const BEAT_CONTENT_MAX = 1000;

/** Pesan error teks babak, atau `undefined` bila valid. */
export function validateBeatContent(raw: string): string | undefined {
  const content = raw.trim();
  if (!content) return "Teks babak tidak boleh kosong.";
  if (content.length > BEAT_CONTENT_MAX) return `Maksimal ${BEAT_CONTENT_MAX} karakter.`;
  return undefined;
}

export const BEAT_DURATION_MIN = 1;
export const BEAT_DURATION_MAX = 600;

/** Pesan error durasi babak (detik, bilangan bulat), atau `undefined` bila valid. */
export function validateBeatDuration(value: unknown): string | undefined {
  if (typeof value !== "number" || !Number.isInteger(value)) return "Durasi harus bilangan bulat (detik).";
  if (value < BEAT_DURATION_MIN || value > BEAT_DURATION_MAX)
    return `Durasi antara ${BEAT_DURATION_MIN}–${BEAT_DURATION_MAX} detik.`;
  return undefined;
}

/** Pesan error jenis babak, atau `undefined` bila valid. */
export function validateBeatLabel(value: unknown): string | undefined {
  return value === "hook" || value === "konflik" || value === "penutup"
    ? undefined
    : "Jenis babak harus hook, konflik, atau penutup.";
}
