import { NextResponse } from "next/server";

import { apiError } from "@/lib/api";
import { getStoryline } from "@/lib/data/storylines";

type Params = { params: Promise<{ id: string }> };

/** GET /api/storylines/:id — satu storyline beserta babaknya (urut). */
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const storyline = getStoryline(id);
  if (!storyline) return apiError(404, "Storyline tidak ditemukan.");
  return NextResponse.json({ storyline });
}
