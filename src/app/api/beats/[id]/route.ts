import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { apiError, readJsonObject } from "@/lib/api";
import { deleteBeat, updateBeat, type BeatPatch } from "@/lib/data/storylines";
import type { BeatLabel } from "@/lib/types";
import {
  validateBeatContent,
  validateBeatDuration,
  validateBeatLabel,
} from "@/lib/validation/storyline";

type Params = { params: Promise<{ id: string }> };

const EDITABLE = ["content", "label", "durationEstimate"] as const;

/**
 * PATCH /api/beats/:id — ubah babak.
 * Body: salah satu atau beberapa dari `{ content, label, durationEstimate }`.
 */
export async function PATCH(request: Request, { params }: Params) {
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;
  const { id } = await params;

  const unknownKeys = Object.keys(body).filter(
    (key) => !(EDITABLE as readonly string[]).includes(key),
  );
  if (unknownKeys.length > 0) {
    return apiError(400, `Kolom tidak bisa diubah: ${unknownKeys.join(", ")}.`);
  }
  if (Object.keys(body).length === 0) {
    return apiError(400, `Kirim minimal satu dari: ${EDITABLE.join(", ")}.`);
  }

  const fields: Record<string, string | undefined> = {};
  const patch: BeatPatch = {};
  if ("content" in body) {
    fields.content =
      typeof body.content === "string" ? validateBeatContent(body.content) : "content harus teks.";
    patch.content = body.content as string;
  }
  if ("label" in body) {
    fields.label = validateBeatLabel(body.label);
    patch.label = body.label as BeatLabel;
  }
  if ("durationEstimate" in body) {
    fields.durationEstimate = validateBeatDuration(body.durationEstimate);
    patch.durationEstimate = body.durationEstimate as number;
  }
  if (Object.values(fields).some(Boolean)) {
    return apiError(422, "Perubahan babak belum valid.", fields);
  }

  const beat = await updateBeat(id, patch);
  if (!beat) return apiError(404, "Babak tidak ditemukan.");
  revalidatePath("/");
  return NextResponse.json({ beat });
}

/** DELETE /api/beats/:id — hapus babak. Babak terakhir storyline tidak bisa dihapus (409). */
export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const result = await deleteBeat(id);
  if (!result.ok) {
    return result.reason === "last_beat"
      ? apiError(409, "Storyline butuh minimal satu babak.")
      : apiError(404, "Babak tidak ditemukan.");
  }
  revalidatePath("/");
  return NextResponse.json({ beat: result.beat });
}
