import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { apiError, readJsonObject } from "@/lib/api";
import { createProject, listProjects } from "@/lib/data/projects";
import { validateNewProject } from "@/lib/validation/project";

/** GET /api/projects — semua proyek (ringkas), terbaru diperbarui di atas. */
export async function GET() {
  return NextResponse.json({ projects: await listProjects() });
}

/**
 * POST /api/projects — buat proyek.
 * Body: `{ title, idea, tone, targetDuration }` (aturan sama dengan form Proyek Baru).
 */
export async function POST(request: Request) {
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  const input = {
    title: typeof body.title === "string" ? body.title : "",
    idea: typeof body.idea === "string" ? body.idea : "",
    tone: typeof body.tone === "string" ? body.tone : "",
    targetDuration: typeof body.targetDuration === "number" ? body.targetDuration : NaN,
  };
  const errors = validateNewProject(input);
  if (Object.keys(errors).length > 0) {
    return apiError(422, "Data proyek belum valid.", errors);
  }

  const project = await createProject(input);
  revalidatePath("/");
  return NextResponse.json({ project }, { status: 201 });
}
