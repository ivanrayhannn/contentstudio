import { sql } from "drizzle-orm";

/**
 * Konvensi bersama skema SQLite Studio Cerita:
 * - Satu pengguna lokal: tidak ada tabel `users` dan kolom `user_id`.
 * - Waktu disimpan sebagai teks ISO 8601 agar sama persis dengan kontrak
 *   frontend (`src/lib/types.ts`) dan bisa diurutkan dengan `Date.parse`.
 * - Nilai enum dijaga dua lapis: tipe TypeScript lewat `enum`, dan `CHECK`
 *   di database supaya data dari luar aplikasi (mis. tool MCP) tetap valid.
 *
 * Mengubah skema? Jalankan `npm run db:generate` untuk membuat migrasi baru.
 */

/** `CHECK (kolom IN ('a', 'b'))` dari daftar nilai enum. */
export function oneOf(column: string, values: readonly string[]) {
  const list = values.map((v) => `'${v}'`).join(", ");
  return sql.raw(`"${column}" IN (${list})`);
}

/** Waktu sekarang dalam ISO 8601 UTC — bawaan kolom waktu di database. */
export const nowIso = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;
