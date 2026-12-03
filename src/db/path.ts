import path from "node:path";

/**
 * Lokasi berkas SQLite. Bawaan `./data/studio-cerita.db` (diabaikan git);
 * bisa diganti lewat variabel lingkungan `DATABASE_PATH`.
 * Dipakai bersama oleh aplikasi dan `drizzle.config.ts`.
 */
export function resolveDatabasePath(): string {
  return path.resolve(
    process.env.DATABASE_PATH?.trim() || path.join("data", "studio-cerita.db"),
  );
}

/** Folder berisi berkas migrasi SQL hasil `drizzle-kit generate`. */
export const MIGRATIONS_FOLDER = path.resolve("drizzle");
