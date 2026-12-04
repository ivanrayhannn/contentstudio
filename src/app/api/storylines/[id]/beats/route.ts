import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { apiError, readJsonObject } from "@/lib/api";
import { addBeat } from "@/lib/data/storylines";
import type { BeatLabel } from "@/lib/types";
import {
  BEAT_CONTENT_MAX,
  validateBeatDuration,
  validateBeatLabel,
} from "@/lib/validation/storyline";

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/storylines/:id/beats — tambah babak.
 * Body: `{ label, index?, content?, durationEstimate? }`. `index` 0 = paling
 * awal; kosong/di luar rentang = paling akhir. `content` boleh kosong.
 */
export async function POST(request: Request, { params }: Params) {
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;
  const { id } = await params;

  const fields: Record<string, string | undefined> = {
    label: validateBeatLabel(body.label),
  };
  if (body.index !== undefined && (typeof body.index !== "number" || !Number.isInteger(body.index))) {
    fields.index = "index harus bilangan bulat.";
  }
  if (body.content !== undefined) {
    if (typeof body.content !== "string") fields.content = "content harus teks.";
    else if (body.content.trim().length > BEAT_CONTENT_MAX)
      fields.content = `Maksimal ${BEAT_CONTENT_MAX} karakter.`;
  }
  if (body.durationEstimate !== undefined) {
    fields.durationEstimate = validateBeatDuration(body.durationEstimate);
  }
  if (Object.values(fields).some(Boolean)) {
    return apiError(422, "Data babak belum valid.", fields);
  }

  const beat = await addBeat(id, {
    label: body.label as BeatLabel,
    index: typeof body.index === "number" ? body.index : Number.MAX_SAFE_INTEGER,
    content: body.content as string | undefined,
    durationEstimate: body.durationEstimate as number | undefined,
  });
  if (!beat) return apiError(404, "Storyline tidak ditemukan.");

  revalidatePath("/");
  return NextResponse.json({ beat }, { status: 201 });
}
