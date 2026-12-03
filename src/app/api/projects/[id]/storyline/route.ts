import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { apiError, requireJsonContentType } from "@/lib/api";
import { startStorylineJob } from "@/lib/data/storyline-jobs";

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/projects/:id/storyline — antrekan job "Buat Storyline".
 *
 * Proses berjalan di latar belakang; respons `202` langsung berisi job-nya.
 * Pantau lewat `GET /api/jobs/:jobId` sampai status `done` atau `failed`.
 * Bila proyek sudah punya job storyline aktif, job itu yang dikembalikan
 * (`reused: true`) — tidak ada job ganda.
 */
export async function POST(request: Request, { params }: Params) {
  const rejected = requireJsonContentType(request);
  if (rejected) return rejected;

  const { id } = await params;
  const started = await startStorylineJob(id);
  if (!started) return apiError(404, "Proyek tidak ditemukan.");

  revalidatePath("/");
  return NextResponse.json(
    {
      job: started.job,
      reused: started.reused,
      statusUrl: `/api/jobs/${started.job.id}`,
    },
    { status: 202, headers: { Location: `/api/jobs/${started.job.id}` } },
  );
}
