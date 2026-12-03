import "server-only";

import fs from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { MIGRATIONS_FOLDER, resolveDatabasePath } from "@/db/path";
import * as schema from "@/db/schema";

export type Db = BetterSQLite3Database<typeof schema>;

/**
 * Satu koneksi SQLite per proses, disimpan di `globalThis` agar tidak dibuka
 * berulang oleh HMR atau bundle Next.js yang berbeda (action vs. halaman).
 */
const globalDb = globalThis as typeof globalThis & {
  __studioCeritaDb?: { db: Db; sqlite: Database.Database };
};

function open(): { db: Db; sqlite: Database.Database } {
  const file = resolveDatabasePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");

  const db = drizzle(sqlite, { schema });
  // Aplikasi lokal: migrasi yang belum jalan diterapkan otomatis saat pertama
  // kali database dibuka, jadi `npm run dev` cukup untuk mulai.
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { db, sqlite };
}

/** Koneksi Drizzle siap pakai (skema sudah termigrasi). */
export function getDb(): Db {
  globalDb.__studioCeritaDb ??= open();
  return globalDb.__studioCeritaDb.db;
}
