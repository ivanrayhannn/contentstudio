/** Aturan validasi storyboard — dipakai bersama oleh papan adegan (klien) dan action (server). */

/** Batas keras durasi satu adegan (detik). */
export const SCENE_DURATION_MIN = 1;
export const SCENE_DURATION_MAX = 60;

/** Rentang yang disarankan PRD per adegan (detik) — di luar ini hanya diberi catatan. */
export const SCENE_SECONDS_SUGGESTED_MIN = 5;
export const SCENE_SECONDS_SUGGESTED_MAX = 10;

/** Pesan error durasi adegan (detik, bilangan bulat), atau `undefined` bila valid. */
export function validateSceneDuration(value: unknown): string | undefined {
  if (typeof value !== "number" || !Number.isInteger(value))
    return "Durasi harus bilangan bulat (detik).";
  if (value < SCENE_DURATION_MIN || value > SCENE_DURATION_MAX)
    return `Durasi adegan antara ${SCENE_DURATION_MIN}–${SCENE_DURATION_MAX} detik.`;
  return undefined;
}

/** Panjang maksimal teks adegan (deskripsi visual, narasi). */
export const SCENE_TEXT_MAX = 1000;
/** Teks di layar sengaja pendek agar terbaca dalam beberapa detik. */
export const SCENE_ON_SCREEN_MAX = 120;

/** Durasi bawaan adegan baru (detik). */
export const DEFAULT_SCENE_SECONDS = 5;

/** Pesan error satu kolom teks adegan, atau `undefined` bila valid. Kosong boleh. */
export function validateSceneText(value: unknown, max = SCENE_TEXT_MAX): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") return "Harus berupa teks.";
  if (value.trim().length > max) return `Maksimal ${max} karakter.`;
  return undefined;
}
