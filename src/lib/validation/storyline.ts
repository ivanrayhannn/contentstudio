/** Aturan validasi teks storyline — dipakai bersama oleh editor (klien) dan action (server). */

export const BEAT_CONTENT_MAX = 1000;

/** Pesan error teks babak, atau `undefined` bila valid. */
export function validateBeatContent(raw: string): string | undefined {
  const content = raw.trim();
  if (!content) return "Teks babak tidak boleh kosong.";
  if (content.length > BEAT_CONTENT_MAX) return `Maksimal ${BEAT_CONTENT_MAX} karakter.`;
  return undefined;
}
