import { NextResponse } from "next/server";

import { apiError } from "@/lib/api";
import { getJob } from "@/lib/data/ai-jobs";
import { kickWorker } from "@/lib/worker";

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/jobs/:id — status proses satu job AI:
 * `queued` → `running` (progress 0–100) → `done` | `failed` (+ errorMessage).
 */
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  kickWorker();
  const job = getJob(id);
  if (!job) return apiError(404, "Job tidak ditemukan.");
  return NextResponse.json(
    { job },
    { headers: { "Cache-Control": "no-store" } },
  );
}
