/** Aturan validasi proyek — dipakai bersama oleh form (klien) dan action (server). */

export const PROJECT_TITLE_MIN = 3;
export const PROJECT_TITLE_MAX = 80;
export const PROJECT_IDEA_MIN = 10;
export const PROJECT_IDEA_MAX = 500;

export interface NewProjectInput {
  title: string;
  idea: string;
}

export type NewProjectErrors = Partial<Record<keyof NewProjectInput, string>>;

/** Pesan error judul, atau `undefined` bila valid. */
export function validateProjectTitle(raw: string): string | undefined {
  const title = raw.trim();
  if (!title) return "Judul wajib diisi.";
  if (title.length < PROJECT_TITLE_MIN) return `Judul minimal ${PROJECT_TITLE_MIN} karakter.`;
  if (title.length > PROJECT_TITLE_MAX) return `Judul maksimal ${PROJECT_TITLE_MAX} karakter.`;
  return undefined;
}

export function validateNewProject(input: NewProjectInput): NewProjectErrors {
  const errors: NewProjectErrors = {};
  const idea = input.idea.trim();

  const titleError = validateProjectTitle(input.title);
  if (titleError) errors.title = titleError;

  if (!idea) errors.idea = "Tulis ide ceritanya dulu.";
  else if (idea.length < PROJECT_IDEA_MIN)
    errors.idea = `Ide minimal ${PROJECT_IDEA_MIN} karakter — ceritakan sedikit lebih banyak.`;
  else if (idea.length > PROJECT_IDEA_MAX)
    errors.idea = `Ide maksimal ${PROJECT_IDEA_MAX} karakter.`;

  return errors;
}
