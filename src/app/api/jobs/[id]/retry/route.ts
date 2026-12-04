import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { apiError, requireJsonContentType } from "@/lib/api";
import { retryStorylineJob } from "@/lib/data/storyline-jobs";

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/jobs/:id/retry — coba lagi job storyline yang gagal.
 *
 * - `202 { job, reused: false }`: job baru diantrekan (job gagal tetap
 *   tersimpan sebagai riwayat).
 * - `200 { job, reused: true }`: job ini sudah pernah dicoba lagi; job
 *   terbarunya yang dikembalikan, jadi aman dipanggil berulang.
 * - `409`: job belum/tidak gagal. `422`: jenis job belum didukung. `404`.
 */
export async function POST(request: Request, { params }: Params) {
  const rejected = requireJsonContentType(request);
  if (rejected) return rejected;

  const { id } = await params;
  const result = await retryStorylineJob(id);

  if (!result.ok) {
    if (result.reason === "not_found") return apiError(404, "Job tidak ditemukan.");
    if (result.reason === "unsupported") {
      return apiError(422, `Job "${result.job?.jobType}" belum bisa dicoba lagi.`);
    }
    return apiError(409, `Hanya job yang gagal yang bisa dicoba lagi (status: ${result.job?.status}).`);
  }

  revalidatePath("/");
  const statusUrl = `/api/jobs/${result.job.id}`;
  return NextResponse.json(
    { job: result.job, reused: result.reused, retriedFrom: id, statusUrl },
    {
      status: result.reused ? 200 : 202,
      headers: result.reused ? undefined : { Location: statusUrl },
    },
  );
}
