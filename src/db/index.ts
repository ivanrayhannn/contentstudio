import "server-only";

import { openDatabase, type Db, type DatabaseHandle } from "@/db/client";

export type { Db };

/**
 * Satu koneksi SQLite per proses, disimpan di `globalThis` agar tidak dibuka
 * berulang oleh HMR atau bundle Next.js yang berbeda (action vs. halaman).
 * Aplikasi lokal: migrasi yang belum jalan diterapkan otomatis saat pertama
 * kali database dibuka, jadi `npm run dev` cukup untuk mulai.
 */
const globalDb = globalThis as typeof globalThis & {
  __studioCeritaDb?: DatabaseHandle;
};

/** Koneksi Drizzle siap pakai (skema sudah termigrasi). */
export function getDb(): Db {
  globalDb.__studioCeritaDb ??= openDatabase();
  return globalDb.__studioCeritaDb.db;
}
