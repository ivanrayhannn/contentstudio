import type { JobStatus } from "@/lib/types";

/** Job masih berjalan (menunggu / diproses)? Aman dipakai di klien & server. */
export function isJobActive(job: { status: JobStatus } | null | undefined): boolean {
  return job?.status === "queued" || job?.status === "running";
}
