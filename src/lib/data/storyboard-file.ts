import "server-only";

import fs from "node:fs";
import path from "node:path";

import { resolveDatabasePath } from "@/db/path";
import type { MockStoryboardJob } from "@/lib/mock-storyboards";
import type { Storyboard } from "@/lib/types";

/**
 * Penyimpanan lokal papan adegan selama storyboard masih data tiruan:
 * satu berkas JSON di samping database (`data/storyboards.json`, diabaikan
 * git). Ditulis atomik (berkas sementara lalu rename) agar tidak setengah
 * jadi bila proses mati saat menulis. Diganti tabel SQLite oleh backend.
 */

const FILE_VERSION = 1;

export interface StoryboardFileData {
  storyboards: Storyboard[];
  jobs: MockStoryboardJob[];
  failures: number;
  savedAt: string;
}

/** Gagal menulis ke disk — pesannya aman ditampilkan ke kreator. */
export class StorageError extends Error {
  override name = "StorageError";
}

export function isStorageError(error: unknown): error is StorageError {
  return error instanceof Error && error.name === "StorageError";
}

export function storyboardFilePath(): string {
  return path.join(path.dirname(resolveDatabasePath()), "storyboards.json");
}

function isValid(data: unknown): data is StoryboardFileData & { version: number } {
  if (typeof data !== "object" || data === null) return false;
  const d = data as Record<string, unknown>;
  return (
    d.version === FILE_VERSION &&
    Array.isArray(d.storyboards) &&
    Array.isArray(d.jobs) &&
    typeof d.failures === "number" &&
    typeof d.savedAt === "string"
  );
}

/**
 * Baca berkas tersimpan, atau `null` bila belum ada. Berkas rusak disisihkan
 * (`.rusak-<waktu>`) agar tidak tertimpa, lalu papan mulai dari data contoh.
 */
export function loadStoryboardFile(): StoryboardFileData | null {
  const file = storyboardFilePath();
  let raw: string;
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn(`[storyboard] tidak bisa membaca ${file}:`, error);
    }
    return null;
  }

  try {
    const data: unknown = JSON.parse(raw);
    if (isValid(data)) {
      const { storyboards, jobs, failures, savedAt } = data;
      return { storyboards, jobs, failures, savedAt };
    }
  } catch {
    // jatuh ke penanganan berkas rusak di bawah
  }
  const backup = `${file}.rusak-${Date.now()}`;
  try {
    fs.renameSync(file, backup);
    console.warn(`[storyboard] ${file} rusak/tidak dikenal; disisihkan ke ${backup}.`);
  } catch (error) {
    console.warn(`[storyboard] ${file} rusak dan tidak bisa disisihkan:`, error);
  }
  return null;
}

/** Tulis seluruh papan ke disk. Melempar `StorageError` bila gagal. */
export function saveStoryboardFile(data: StoryboardFileData): void {
  const file = storyboardFilePath();
  const tmp = `${file}.tmp`;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify({ version: FILE_VERSION, ...data }, null, 2));
    fs.renameSync(tmp, file);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    console.error(`[storyboard] gagal menyimpan ${file}:`, error);
    throw new StorageError(
      code === "ENOSPC"
        ? "Disk penuh — perubahan papan belum tersimpan ke komputer."
        : `Perubahan papan belum tersimpan ke komputer${code ? ` (${code})` : ""}.`,
    );
  }
}
