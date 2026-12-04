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
