import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { apiError, readJsonObject } from "@/lib/api";
import { findProject, getProjectDetail, updateProject, type ProjectPatch } from "@/lib/data/projects";
import { validateProjectTitle, validateStoryStyle } from "@/lib/validation/project";

type Params = { params: Promise<{ id: string }> };

const EDITABLE = ["title", "tone", "targetDuration"] as const;

/** GET /api/projects/:id — proyek beserta storyline terbaru & job terakhir. */
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const detail = await getProjectDetail(id);
  if (!detail) return apiError(404, "Proyek tidak ditemukan.");
  return NextResponse.json(detail);
}

/**
 * PATCH /api/projects/:id — ubah sebagian proyek.
 * Body: salah satu atau beberapa dari `{ title, tone, targetDuration }`.
 */
export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  const unknownKeys = Object.keys(body).filter(
    (key) => !(EDITABLE as readonly string[]).includes(key),
  );
  if (unknownKeys.length > 0) {
    return apiError(400, `Kolom tidak bisa diubah: ${unknownKeys.join(", ")}.`);
  }
  if (Object.keys(body).length === 0) {
    return apiError(400, `Kirim minimal satu dari: ${EDITABLE.join(", ")}.`);
  }

  const current = findProject(id);
  if (!current) return apiError(404, "Proyek tidak ditemukan.");

  const fields: Record<string, string | undefined> = {};
  const patch: ProjectPatch = {};

  if ("title" in body) {
    const title = typeof body.title === "string" ? body.title : "";
    fields.title = validateProjectTitle(title);
    patch.title = title;
  }
  if ("tone" in body || "targetDuration" in body) {
    // Gaya divalidasi utuh: nilai yang tidak dikirim memakai nilai sekarang.
    const style = {
      tone: "tone" in body ? (typeof body.tone === "string" ? body.tone : "") : current.tone,
      targetDuration:
        "targetDuration" in body
          ? typeof body.targetDuration === "number"
            ? body.targetDuration
            : NaN
          : current.targetDuration,
    };
    const errors = validateStoryStyle(style);
    if ("tone" in body) fields.tone = errors.tone;
    if ("targetDuration" in body) fields.targetDuration = errors.targetDuration;
    patch.tone = style.tone;
    patch.targetDuration = style.targetDuration;
  }

  if (Object.values(fields).some(Boolean)) {
    return apiError(422, "Perubahan proyek belum valid.", fields);
  }

  const project = await updateProject(id, patch);
  if (!project) return apiError(404, "Proyek tidak ditemukan.");
  revalidatePath("/");
  return NextResponse.json({ project });
}
