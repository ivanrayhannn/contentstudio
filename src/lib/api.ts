import "server-only";

import { NextResponse } from "next/server";

/** Bentuk error seragam untuk semua Route Handler `/api/*`. */
export function apiError(
  status: number,
  message: string,
  fields?: Record<string, string | undefined>,
): NextResponse {
  return NextResponse.json({ error: message, ...(fields && { fields }) }, { status });
}

/**
 * Tolak permintaan yang mengubah data tanpa `Content-Type: application/json`
 * (alasan sama dengan `readJsonObject`). Mengembalikan respons error, atau
 * `null` bila lolos. Body boleh kosong.
 */
export function requireJsonContentType(request: Request): NextResponse | null {
  const type = request.headers.get("content-type") ?? "";
  return type.toLowerCase().startsWith("application/json")
    ? null
    : apiError(415, "Gunakan Content-Type: application/json.");
}

/**
 * Baca body JSON berupa objek. Wajib `Content-Type: application/json` —
 * permintaan lintas situs dengan tipe itu selalu lewat preflight CORS, jadi
 * halaman web lain tidak bisa diam-diam mengubah data di localhost.
 */
export async function readJsonObject(
  request: Request,
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  const rejected = requireJsonContentType(request);
  if (rejected) return { ok: false, response: rejected };
  try {
    const body: unknown = await request.json();
    if (body && typeof body === "object" && !Array.isArray(body)) {
      return { ok: true, body: body as Record<string, unknown> };
    }
  } catch {
    // jatuh ke error di bawah
  }
  return { ok: false, response: apiError(400, "Body harus berupa objek JSON yang valid.") };
}
