"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { mergeVideoAction, rerenderClipsAction } from "@/app/actions/video";
import type { ClipStatus, JobStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const POLL_MS = 1_000;

export interface WatchedClip {
  id: string;
  sceneId: string;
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

/* ------------------------------ Keadaan tab ------------------------------ */

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/**
 * Tab sedang terlihat? Server berjalan lokal, jadi status tetap bisa
 * diperbarui walau komputer offline — yang dijeda hanya saat tab tersembunyi.
 */
function useTabVisible(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState !== "hidden",
    () => true,
  );
}

/**
 * Memantau klip & penggabungan proyek yang dibuka: menyegarkan halaman tiap
 * detik selama ada pekerjaan berjalan (di proyek mana pun) — dijeda saat tab
 * tersembunyi, lalu langsung menyegarkan saat tab dibuka lagi — dan
 * memberi toast saat klip/video selesai atau gagal, lengkap dengan tombol
 * coba lagi. Tidak merender apa pun. Pasang dengan `key={projectId}`.
 */
export function ClipWatcher({
  projectId,
  clips,
  render,
  autoMerge,
  anyActive,
}: {
  projectId: string;
  clips: WatchedClip[];
  render: WatchedRender | null;
  /** Proyek menunggu penggabungan otomatis. */
  autoMerge: boolean;
  anyActive: boolean;
}) {
  const router = useRouter();
  const visible = useTabVisible();
  const seen = useRef(new Map<string, ClipStatus>());
  const seenRender = useRef<{ render: WatchedRender | null; autoMerge: boolean }>({ render, autoMerge });

  useEffect(() => {
    const prev = seen.current;
    const ready: number[] = [];
    const failed: WatchedClip[] = [];
    for (const clip of clips) {
      // Klip adegan ini sedang dibuat ulang: toast gagalnya sudah tidak relevan.
      if (active(clip.status)) toast.dismiss(`clip-failed-${clip.sceneId}`);
      if (!active(prev.get(clip.id)) || active(clip.status)) continue;
      if (clip.status === "ready") ready.push(clip.sceneNumber);
      if (clip.status === "failed") failed.push(clip);
    }
    if (ready.length === 1) toast.success(`Klip adegan ${ready[0]} siap`);
    if (ready.length > 1) toast.success(`Klip adegan ${ready.join(", ")} siap`);
    for (const clip of failed) {
      toast.error(`Klip adegan ${clip.sceneNumber} gagal`, {
        id: `clip-failed-${clip.sceneId}`,
        description: clip.errorMessage ?? "Coba render ulang adegan ini.",
        duration: 10_000,
        action: {
          label: "Render ulang",
          onClick: async () => {
            const result = await rerenderClipsAction(projectId, [clip.sceneId]);
            if (result.ok) toast.success(`Adegan ${clip.sceneNumber} diantrekan ulang`);
            else toast.error("Belum bisa render ulang", { description: result.error });
            router.refresh();
          },
        },
      });
    }
    if (prev.size > 0 && [...prev.values()].some(active) && !clips.some((c) => active(c.status))) {
      const failedNow = clips.filter((c) => c.status === "failed").length;
      if (failedNow > 0) {
        toast.warning("Antrean klip selesai, tapi ada yang gagal", {
          description: `${failedNow} klip gagal. Render ulang agar video utuh bisa digabung.`,
        });
      } else {
        toast.info("Antrean klip proyek ini selesai");
      }
    }
    seen.current = new Map(clips.map((c) => [c.id, c.status]));
  }, [clips, projectId, router]);

  useEffect(() => {
    const prev = seenRender.current;
    seenRender.current = { render, autoMerge };
    if (!render) return;
    const sameJob = prev.render?.jobId === render.jobId;
    if (!sameJob && prev.render) toast.dismiss(`render-failed-${prev.render.jobId}`);
    if (!sameJob && prev.autoMerge) {
      // Job baru yang dimulai sendiri setelah semua klip siap.
      if (active(render.status)) {
        toast.info("Semua klip siap — video utuh digabung otomatis");
        return;
      }
    } else if (!sameJob || !active(prev.render?.status) || active(render.status)) {
      return;
    }
    if (render.status === "done") {
      toast.success(`Video utuh versi ${render.version} siap`, {
        description: "Klik bingkai video untuk menontonnya.",
      });
    } else if (render.status === "failed") {
      toast.error("Penggabungan video gagal", {
        id: `render-failed-${render.jobId}`,
        description: render.errorMessage ?? undefined,
        duration: 10_000,
        action: {
          label: "Coba lagi",
          onClick: async () => {
            const result = await mergeVideoAction(projectId);
            if (!result.ok) toast.error("Belum bisa menggabung video", { description: result.error });
            router.refresh();
          },
        },
      });
    }
  }, [render, autoMerge, projectId, router]);

  const polling = anyActive && visible;
  useEffect(() => {
    if (!polling) return;
    // Langsung segarkan saat polling (kembali) aktif, mis. tab terlihat lagi.
    router.refresh();
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [polling, router]);

  return null;
}

/** Penanda kecil bahwa status di halaman ini diperbarui otomatis (atau sedang dijeda). */
export function LiveStatus({ active: working }: { active: boolean }) {
  const visible = useTabVisible();
  if (!working) return null;
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <span aria-hidden className="relative flex size-2">
        {visible && (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/50 motion-reduce:hidden" />
        )}
        <span
          className={cn(
            "relative inline-flex size-2 rounded-full",
            visible ? "bg-primary" : "bg-muted-foreground/50",
          )}
        />
      </span>
      {visible ? "Status diperbarui otomatis" : "Pembaruan dijeda selama tab tidak dibuka"}
    </p>
  );
}
