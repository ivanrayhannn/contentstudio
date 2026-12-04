import {
  CircleAlertIcon,
  CircleCheckIcon,
  ClockIcon,
  ImageIcon,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatDuration, formatTimecode, sceneStatusLabel } from "@/lib/format";
import type { Platform, Scene, SceneStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const statusIcon: Record<SceneStatus, LucideIcon> = {
  pending: ImageIcon,
  queued: ClockIcon,
  rendered: CircleCheckIcon,
  failed: CircleAlertIcon,
};

/** Rasio bingkai mengikuti platform: YouTube mendatar, TikTok/Reels tegak. */
const frameShape: Record<Platform, string> = {
  youtube: "aspect-video w-24 sm:w-40",
  tiktok: "aspect-[9/16] w-16 sm:w-24",
  reels: "aspect-[9/16] w-16 sm:w-24",
};

export function SceneStatusBadge({ status }: { status: SceneStatus }) {
  const Icon = statusIcon[status];
  return (
    <Badge
      variant={status === "failed" ? "destructive" : status === "pending" ? "outline" : "secondary"}
      className="gap-1"
    >
      <Icon className="size-3" />
      {sceneStatusLabel[status]}
    </Badge>
  );
}

/** Bingkai pratinjau adegan; gambar/klip baru ada di fase video. */
function SceneFrame({ scene, platform }: { scene: Scene; platform: Platform }) {
  const Icon = statusIcon[scene.status];
  return (
    <div
      aria-hidden
      className={cn(
        "relative grid shrink-0 place-items-center self-start overflow-hidden rounded-lg border bg-muted text-muted-foreground",
        frameShape[platform],
        scene.status === "rendered" && "border-primary/40 bg-primary/10 text-primary",
        scene.status === "failed" && "border-destructive/40 bg-destructive/10 text-destructive",
      )}
    >
      <Icon className="absolute top-1.5 right-1.5 size-3.5" />
      <span className="font-heading text-2xl font-semibold tabular-nums">
        {scene.orderIndex + 1}
      </span>
      {scene.onScreenText && (
        <span className="absolute inset-x-1 bottom-1 truncate rounded bg-background/80 px-1 text-center text-[9px] leading-4 text-foreground">
          {scene.onScreenText}
        </span>
      )}
    </div>
  );
}

/** Satu adegan di papan: bingkai, waktu, visual, narasi, teks layar. */
export function SceneCard({
  scene,
  start,
  platform,
}: {
  scene: Scene;
  /** Detik mulai, dari durasi adegan-adegan sebelumnya. */
  start: number;
  platform: Platform;
}) {
  const end = start + scene.durationSeconds;
  const outOfRange = scene.durationSeconds < 5 || scene.durationSeconds > 10;

  return (
    <article
      aria-labelledby={`${scene.id}-title`}
      className="flex gap-3 rounded-xl border bg-card p-3 sm:gap-4 sm:p-4"
    >
      <SceneFrame scene={scene} platform={platform} />

      <div className="min-w-0 flex-1 space-y-3">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h3 id={`${scene.id}-title`} className="text-sm font-medium">
            Adegan {scene.orderIndex + 1}
            <span className="ml-2 font-normal whitespace-nowrap text-muted-foreground tabular-nums">
              {formatTimecode(start)}–{formatTimecode(end)} · {formatDuration(scene.durationSeconds)}
            </span>
          </h3>
          <SceneStatusBadge status={scene.status} />
        </header>

        <dl className="space-y-2.5 text-sm">
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Visual</dt>
            <dd className="text-pretty">{scene.visualDescription}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Narasi</dt>
            <dd className="text-pretty italic">{scene.narration || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Teks di layar</dt>
            <dd className={cn(!scene.onScreenText && "text-muted-foreground")}>
              {scene.onScreenText || "Tidak ada"}
            </dd>
          </div>
        </dl>

        {outOfRange && (
          <p className="text-xs text-muted-foreground">
            Di luar rentang 5–10 dtk yang disarankan per adegan.
          </p>
        )}
      </div>
    </article>
  );
}
