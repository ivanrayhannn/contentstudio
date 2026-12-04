"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import type { ClipStatus, JobStatus } from "@/lib/types";

const POLL_MS = 1_000;

export interface WatchedClip {
  id: string;
  sceneNumber: number;
  status: ClipStatus;
  errorMessage: string | null;
}

/** Job penggabungan video proyek yang dibuka. */
export interface WatchedRender {
  jobId: string;
  status: JobStatus;
  version: number;
  errorMessage: string | null;
}

const active = (s: ClipStatus | JobStatus | undefined) => s === "queued" || s === "running";

/**
 * Memantau klip proyek yang dibuka: menyegarkan halaman selama ada klip
 * mengantre/dibuat (di proyek mana pun), lalu memberi toast saat klip proyek
 * ini selesai atau gagal. Tidak merender apa pun. Pasang dengan `key={projectId}`.
 */
export function ClipWatcher({
  clips,
  render,
  anyActive,
}: {
  clips: WatchedClip[];
  render: WatchedRender | null;
  anyActive: boolean;
}) {
  const router = useRouter();
  const seen = useRef(new Map<string, ClipStatus>());
  const seenRender = useRef<WatchedRender | null>(render);

  useEffect(() => {
    const prev = seenRender.current;
    seenRender.current = render;
    if (!render || !prev || prev.jobId !== render.jobId) return;
    if (!active(prev.status) || active(render.status)) return;
    if (render.status === "done") {
      toast.success(`Video utuh versi ${render.version} siap`, {
        description: "Klik bingkai video untuk menontonnya.",
      });
    } else if (render.status === "failed") {
      toast.error("Penggabungan video gagal", { description: render.errorMessage ?? undefined });
    }
  }, [render]);

  useEffect(() => {
    const prev = seen.current;
    const ready: number[] = [];
    const failed: WatchedClip[] = [];
    for (const clip of clips) {
      if (!active(prev.get(clip.id)) || active(clip.status)) continue;
      if (clip.status === "ready") ready.push(clip.sceneNumber);
      if (clip.status === "failed") failed.push(clip);
    }
    if (ready.length === 1) toast.success(`Klip adegan ${ready[0]} siap`);
    if (ready.length > 1) toast.success(`Klip adegan ${ready.join(", ")} siap`);
    for (const clip of failed) {
      toast.error(`Klip adegan ${clip.sceneNumber} gagal`, {
        description: clip.errorMessage ?? undefined,
      });
    }
    if (prev.size > 0 && [...prev.values()].some(active) && !clips.some((c) => active(c.status))) {
      toast.info("Antrean klip proyek ini selesai");
    }
    seen.current = new Map(clips.map((c) => [c.id, c.status]));
  }, [clips]);

  useEffect(() => {
    if (!anyActive) return;
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [anyActive, router]);

  return null;
}
