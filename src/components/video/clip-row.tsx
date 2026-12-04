import {
  CircleAlertIcon,
  CircleCheckIcon,
  ClockIcon,
  FilmIcon,
  Loader2Icon,
  PlayIcon,
  type LucideIcon,
} from "lucide-react";

import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PreviewTrigger } from "@/components/video/clip-preview";
import { RerenderButton } from "@/components/video/rerender-button";
import { isSceneIncomplete } from "@/lib/storyboard";
import type { ClipSchedule } from "@/lib/data/videos";
import { clipStatusLabel, formatDateTime, formatDuration, formatTimecode } from "@/lib/format";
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

const STAGES = [
  { key: "queued", label: "Antre" },
  { key: "running", label: "Membuat klip" },
  { key: "ready", label: "Siap" },
] as const;

/**
 * Panel progres satu klip: tahap (Antre → Membuat klip → Siap), angka
 * progres, dan perkiraan waktu dari antrean.
 */
function ClipProgressPanel({
  clip,
  schedule,
  sceneNumber,
}: {
  clip: Clip;
  schedule: ClipSchedule | undefined;
  sceneNumber: number;
}) {
  const reached = clip.status === "failed" ? 1 : STAGES.findIndex((s) => s.key === clip.status);

  let detail: string;
  switch (clip.status) {
    case "queued":
      detail = [
        schedule?.queuePosition ? `Antrean ke-${schedule.queuePosition}` : "Mengantre",
        schedule?.startsInSeconds != null &&
          (schedule.startsInSeconds === 0
            ? "segera mulai"
            : `mulai ± ${formatDuration(schedule.startsInSeconds)} lagi`),
      ]
        .filter(Boolean)
        .join(" · ");
      break;
    case "running":
      detail = `${clip.progress}%${
        schedule?.remainingSeconds != null
          ? ` · sisa ± ${formatDuration(Math.max(1, schedule.remainingSeconds))}`
          : ""
      }`;
      break;
    case "ready":
      detail = `Klip ${formatDuration(clip.durationSeconds)}${
        clip.finishedAt ? ` · selesai ${formatDateTime(clip.finishedAt)}` : ""
      }`;
      break;
    case "failed":
      detail = `Berhenti di ${clip.progress}%${
        clip.finishedAt ? ` · ${formatDateTime(clip.finishedAt)}` : ""
      }`;
      break;
  }

  // Klip siap: cukup satu baris keterangan, tahapnya tidak perlu diulang di setiap baris.
  if (clip.status === "ready") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-xs text-muted-foreground tabular-nums">{detail}</p>
        <PreviewTrigger
          sceneId={clip.sceneId}
          label={`Pratinjau klip adegan ${sceneNumber}`}
          className="inline-flex items-center gap-1 px-1 text-xs font-medium hover:underline"
        >
          <PlayIcon aria-hidden className="size-3" />
          Pratinjau
        </PreviewTrigger>
      </div>
    );
  }

  return (
    <div className="space-y-1.5" aria-live={clip.status === "running" ? "off" : "polite"}>
      <ol
        aria-label={`Tahap klip adegan ${sceneNumber}`}
        className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs"
      >
        {STAGES.map((stage, i) => {
          const failedHere = clip.status === "failed" && i === reached;
          const done = i < reached || clip.status === "ready";
          const current = i === reached && clip.status !== "ready";
          return (
            <li
              key={stage.key}
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex items-center gap-1.5",
                !done && !current && "text-muted-foreground/70",
                current && "font-medium",
                failedHere && "text-destructive",
              )}
            >
              {i > 0 && <span aria-hidden className="h-px w-3 bg-border" />}
              <span
                aria-hidden
                className={cn(
                  "size-2 rounded-full border",
                  done && "border-primary bg-primary",
                  current && !failedHere && "border-primary bg-primary/30",
                  failedHere && "border-destructive bg-destructive",
                  !done && !current && "border-muted-foreground/40",
                )}
              />
              {failedHere ? "Gagal dibuat" : stage.label}
            </li>
          );
        })}
        <li className="ml-auto text-muted-foreground tabular-nums">{detail}</li>
      </ol>

      {clip.status === "running" && (
        <div
          role="progressbar"
          aria-label={`Progres klip adegan ${sceneNumber}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clip.progress}
          className="h-1 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-700 ease-linear motion-reduce:transition-none"
            style={{ width: `${clip.progress}%` }}
          />
        </div>
      )}
    </div>
  );
}

/** Satu adegan di halaman Generate Video: bingkai klip, info adegan, status klip. */
export function ClipRow({
  projectId,
  scene,
  clip,
  start,
  platform,
  schedule,
}: {
  projectId: string;
  scene: Scene;
  clip: Clip | undefined;
  /** Perkiraan antrean (klip mengantre/sedang dibuat). */
  schedule?: ClipSchedule;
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
      {status === "ready" ? (
        <PreviewTrigger
          sceneId={scene.id}
          label={`Putar pratinjau klip adegan ${scene.orderIndex + 1}`}
          className="group/thumb shrink-0 self-start"
        >
          <span
            className={cn(
              "relative grid place-items-center overflow-hidden rounded-md border border-primary/50 bg-primary/90 text-primary-foreground",
              thumbShape[platform],
            )}
          >
            <span className="font-heading text-sm font-semibold tabular-nums transition-opacity group-hover/thumb:opacity-0 group-focus-visible/thumb:opacity-0">
              {scene.orderIndex + 1}
            </span>
            <PlayIcon
              aria-hidden
              className="absolute size-5 opacity-0 transition-opacity group-hover/thumb:opacity-100 group-focus-visible/thumb:opacity-100"
            />
          </span>
        </PreviewTrigger>
      ) : (
        <div
          aria-hidden
          className={cn(
            "relative grid shrink-0 place-items-center self-start overflow-hidden rounded-md border bg-muted text-muted-foreground",
            thumbShape[platform],
            status === "failed" && "border-destructive/40 bg-destructive/10 text-destructive",
          )}
        >
          <span className="font-heading text-sm font-semibold tabular-nums">
            {scene.orderIndex + 1}
          </span>
        </div>
      )}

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

        {!clip && isSceneIncomplete(scene) && (
          <p className="text-xs text-muted-foreground text-pretty">
            Klip belum bisa dibuat: lengkapi deskripsi visualnya di{" "}
            <Link href={`/storyboard?proyek=${projectId}`} className="underline underline-offset-2">
              Storyboard
            </Link>
            .
          </p>
        )}

        {clip && (
          <ClipProgressPanel clip={clip} schedule={schedule} sceneNumber={scene.orderIndex + 1} />
        )}

        {clip?.status === "failed" && (
          <div className="space-y-2">
            {clip.errorMessage && (
              <p className="text-xs text-destructive text-pretty">{clip.errorMessage}</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <RerenderButton
                projectId={projectId}
                sceneIds={[scene.id]}
                size="xs"
                variant="outline"
                disabled={isSceneIncomplete(scene)}
                aria-label={`Render ulang klip adegan ${scene.orderIndex + 1}`}
              >
                Render ulang
              </RerenderButton>
              <Button size="xs" variant="ghost" asChild>
                <Link href={`/storyboard?proyek=${projectId}`}>Ubah adegan di Storyboard</Link>
              </Button>
              {isSceneIncomplete(scene) && (
                <span className="text-xs text-muted-foreground">
                  Lengkapi deskripsi visual dulu agar bisa dirender ulang.
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
