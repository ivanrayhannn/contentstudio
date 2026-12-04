import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { apiError, readJsonObject } from "@/lib/api";
import { reorderBeats } from "@/lib/data/storylines";

type Params = { params: Promise<{ id: string }> };

/**
 * PUT /api/storylines/:id/beats/order — susun ulang babak.
 * Body: `{ beatIds: string[] }` berisi tepat semua id babak storyline itu,
 * dalam urutan baru. Respons: babak dalam urutan baru.
 */
export async function PUT(request: Request, { params }: Params) {
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const { beatIds } = parsed.body;
  const { id } = await params;

  if (!Array.isArray(beatIds) || !beatIds.every((b) => typeof b === "string")) {
    return apiError(422, "beatIds harus berupa daftar id babak.", {
      beatIds: "Kirim daftar id babak (teks).",
    });
  }

  const result = await reorderBeats(id, beatIds);
  if (!result.ok) {
    if (result.reason === "not_found") return apiError(404, "Storyline tidak ditemukan.");
    return apiError(422, "beatIds harus berisi tepat semua babak storyline ini, masing-masing sekali.", {
      beatIds: "Daftar tidak cocok dengan babak yang ada.",
    });
  }

  revalidatePath("/");
  return NextResponse.json({ beats: result.beats });
}
