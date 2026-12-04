import {
  CircleAlertIcon,
  CircleCheckIcon,
  ClockIcon,
  FilmIcon,
  Loader2Icon,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { clipStatusLabel, formatDuration, formatTimecode } from "@/lib/format";
import type { Clip, ClipStatus, Platform, Scene } from "@/lib/types";
import { cn } from "@/lib/utils";

const statusIcon: Record<ClipStatus | "none", LucideIcon> = {
  none: FilmIcon,
  queued: ClockIcon,
  running: Loader2Icon,
  ready: CircleCheckIcon,
  failed: CircleAlertIcon,
};

const thumbShape: Record<Platform, string> = {
  youtube: "aspect-video w-20 sm:w-28",
  tiktok: "aspect-[9/16] w-11 sm:w-14",
  reels: "aspect-[9/16] w-11 sm:w-14",
};

export function ClipStatusBadge({ clip }: { clip: Clip | undefined }) {
  const key = clip?.status ?? "none";
  const Icon = statusIcon[key];
  return (
    <Badge
      variant={key === "failed" ? "destructive" : key === "none" ? "outline" : "secondary"}
      className="gap-1"
    >
      <Icon className={cn("size-3", key === "running" && "animate-spin")} />
      {clip ? clipStatusLabel[clip.status] : "Belum dibuat"}
    </Badge>
  );
}

/** Satu adegan di halaman Generate Video: bingkai klip, info adegan, status klip. */
export function ClipRow({
  scene,
  clip,
  start,
  platform,
}: {
  scene: Scene;
  clip: Clip | undefined;
  /** Detik mulai adegan dalam video utuh. */
  start: number;
  platform: Platform;
}) {
  const status = clip?.status;
  return (
    <article
      aria-labelledby={`${scene.id}-clip`}
      data-clip-status={status ?? "none"}
      className={cn(
        "flex gap-3 rounded-xl border bg-card p-3 sm:gap-4",
        status === "failed" && "border-destructive/40",
      )}
    >
      <div
        aria-hidden
        className={cn(
          "relative grid shrink-0 place-items-center self-start overflow-hidden rounded-md border bg-muted text-muted-foreground",
          thumbShape[platform],
          status === "ready" && "border-primary/50 bg-primary/90 text-primary-foreground",
          status === "failed" && "border-destructive/40 bg-destructive/10 text-destructive",
        )}
      >
        <span className="font-heading text-sm font-semibold tabular-nums">
          {scene.orderIndex + 1}
        </span>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <header className="flex items-start justify-between gap-2">
          <h4 id={`${scene.id}-clip`} className="text-sm font-medium">
            Adegan {scene.orderIndex + 1}
            <span className="ml-2 font-normal whitespace-nowrap text-muted-foreground tabular-nums">
              {formatTimecode(start)} · {formatDuration(scene.durationSeconds)}
            </span>
          </h4>
          <ClipStatusBadge clip={clip} />
        </header>

        <p className="line-clamp-1 text-sm text-muted-foreground">
          {scene.visualDescription || (
            <span className="italic">Belum ada deskripsi visual</span>
          )}
        </p>

        {clip?.status === "running" && (
          <div
            role="progressbar"
            aria-label={`Progres klip adegan ${scene.orderIndex + 1}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={clip.progress}
            className="h-1 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${clip.progress}%` }} />
          </div>
        )}

        {clip?.status === "failed" && clip.errorMessage && (
          <p className="text-xs text-destructive text-pretty">{clip.errorMessage}</p>
        )}
      </div>
    </article>
  );
}
