"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { isJobActive } from "@/lib/jobs";
import type { AiJob, JobType } from "@/lib/types";

const POLL_MS = 1_000;

/** Toast saat job selesai/gagal, per jenis job. */
const messages: Partial<Record<JobType, { done: [string, string]; failed: string }>> = {
  storyline: { done: ["Storyline siap", "Silakan baca & sunting."], failed: "Storyline gagal dibuat" },
  storyboard: { done: ["Storyboard siap", "Adegan sudah bisa dibaca."], failed: "Storyboard gagal dibuat" },
};

/**
 * Memantau job terakhir proyek yang dibuka: menyegarkan halaman selama job
 * aktif, lalu memberi toast saat selesai/gagal. Tidak merender apa pun.
 * Pasang dengan `key={projectId}` agar riwayat status tidak terbawa antar proyek.
 */
export function JobWatcher({
  job,
  otherJobsActive = false,
}: {
  job: AiJob | null;
  /** Ada job aktif di proyek lain (badge daftar perlu ikut segar). */
  otherJobsActive?: boolean;
}) {
  const router = useRouter();
  const seen = useRef<{ id: string; status: AiJob["status"] } | null>(null);
  const active = isJobActive(job) || otherJobsActive;

  useEffect(() => {
    const prev = seen.current;
    if (job && prev?.id === job.id && isJobActive(prev) && !isJobActive(job)) {
      const text = messages[job.jobType];
      if (text && job.status === "done") toast.success(text.done[0], { description: text.done[1] });
      if (text && job.status === "failed") toast.error(text.failed, { description: job.errorMessage ?? undefined });
    }
    seen.current = job ? { id: job.id, status: job.status } : null;
  }, [job]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [active, router]);

  return null;
}
