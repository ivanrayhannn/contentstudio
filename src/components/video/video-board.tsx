import Link from "next/link";
import { ClapperboardIcon, LayoutGridIcon, Loader2Icon, PlayIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StubButton } from "@/components/ruang-cerita/stub-button";
import { ClipPreviewProvider, type PreviewItem } from "@/components/video/clip-preview";
import { ClipRow } from "@/components/video/clip-row";
import { RerenderButton } from "@/components/video/rerender-button";
import type { VideoBoard as VideoBoardData } from "@/lib/data/videos";
import {
  formatDateTime,
  formatDuration,
  platformLabel,
  videoStatusLabel,
} from "@/lib/format";
import type { Clip, ClipStatus, Platform, Project } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Bingkai video utuh: besar saat ada video, ringkas saat masih menunggu klip. */
const finalShape: Record<Platform, { large: string; small: string }> = {
  youtube: { large: "aspect-video w-full", small: "aspect-video w-28 sm:w-40" },
  tiktok: { large: "aspect-[9/16] w-36 sm:w-44", small: "aspect-[9/16] w-14 sm:w-20" },
  reels: { large: "aspect-[9/16] w-36 sm:w-44", small: "aspect-[9/16] w-14 sm:w-20" },
};

type Bucket = ClipStatus | "none";

const bucketOrder: Bucket[] = ["ready", "running", "queued", "failed", "none"];
const bucketLabel: Record<Bucket, string> = {
  ready: "siap",
  running: "dibuat",
  queued: "mengantre",
  failed: "gagal",
  none: "belum dibuat",
};
const bucketTone: Record<Bucket, string> = {
  ready: "bg-primary",
  running: "bg-primary/50",
  queued: "bg-muted-foreground/40",
  failed: "bg-destructive",
  none: "bg-muted-foreground/15",
};

/** Bilah progres semua klip: satu segmen per adegan, warna sesuai status. */
function ClipProgress({ buckets }: { buckets: Bucket[] }) {
  const counts = bucketOrder
    .map((b) => [b, buckets.filter((x) => x === b).length] as const)
    .filter(([, n]) => n > 0);
  const ready = buckets.filter((b) => b === "ready").length;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">
          {ready} dari {buckets.length} klip siap
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {Math.round((ready / Math.max(1, buckets.length)) * 100)}%
        </span>
      </div>
      <div
        role="img"
        aria-label={counts.map(([b, n]) => `${n} ${bucketLabel[b]}`).join(", ")}
        className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted"
      >
        {buckets.map((b, i) => (
          <span key={i} className={cn("h-full flex-1", bucketTone[b])} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {counts.map(([b, n]) => (
          <li key={b} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-2 rounded-full", bucketTone[b])} />
            {n} {bucketLabel[b]}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Satu kalimat tentang antrean proyek ini: adegan yang sedang dibuat & perkiraan selesai. */
function QueueSummary({
  rows,
  schedule,
}: {
  rows: { scene: { id: string; orderIndex: number }; clip: Clip | undefined }[];
  schedule: VideoBoardData["schedule"];
}) {
  const running = rows.filter((r) => r.clip?.status === "running");
  const queued = rows.filter((r) => r.clip?.status === "queued");
  if (running.length === 0 && queued.length === 0) return null;
  const finish = Math.max(...[...running, ...queued].map((r) => schedule[r.scene.id]?.remainingSeconds ?? 0));

  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
      <Loader2Icon aria-hidden className="size-3 animate-spin" />
      {running.length > 0
        ? `Sedang membuat klip adegan ${running.map((r) => r.scene.orderIndex + 1).join(", ")}`
        : "Menunggu giliran worker"}
      {queued.length > 0 && ` · ${queued.length} mengantre`}
      {finish > 0 && ` · semua selesai ± ${formatDuration(finish)} lagi`}
    </p>
  );
}

/** Kartu video utuh: pratinjau bila sudah digabung, atau penjelasan kapan terbentuk. */
function FinalVideo({
  project,
  board,
  ready,
  total,
}: {
  project: Project;
  board: VideoBoardData;
  ready: number;
  total: number;
}) {
  const { video } = board;
  const large = !!video;
  const stacked = large && project.platform === "youtube";

  return (
    <section
      aria-label="Video utuh"
      className={cn("gap-4 rounded-xl border p-4", stacked ? "space-y-3" : "flex items-start")}
    >
      <div
        className={cn(
          "grid shrink-0 place-items-center rounded-lg border bg-muted text-muted-foreground",
          large ? finalShape[project.platform].large : finalShape[project.platform].small,
          video?.status === "ready" && "bg-primary text-primary-foreground",
        )}
      >
        {video?.status === "ready" ? (
          <PlayIcon aria-hidden className="size-8" />
        ) : (
          <ClapperboardIcon aria-hidden className="size-6" />
        )}
      </div>
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-medium">Video utuh</h3>
          {video && (
            <Badge variant={video.status === "failed" ? "destructive" : "secondary"}>
              {videoStatusLabel[video.status]}
            </Badge>
          )}
        </div>
        {video ? (
          <p className="text-sm text-muted-foreground">
            {formatDuration(video.durationSeconds)} · versi {video.currentVersion} · diperbarui{" "}
            {formatDateTime(video.updatedAt)}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground text-pretty">
            Terbentuk otomatis setelah semua klip siap ({ready}/{total}): klip disusun sesuai
            urutan storyboard, lalu ditambah narasi dan musik latar.
          </p>
        )}
      </div>
    </section>
  );
}

/** Halaman Generate Video satu proyek: progres klip, video utuh, daftar klip per adegan. */
export function VideoBoard({ project, board }: { project: Project; board: VideoBoardData }) {
  const { storyboard, clips, schedule } = board;
  const buckets: Bucket[] = storyboard.scenes.map((s) => clips[s.id]?.status ?? "none");
  const ready = buckets.filter((b) => b === "ready").length;
  const failedCount = buckets.filter((b) => b === "failed").length;
  const total = storyboard.scenes.reduce((sum, s) => sum + s.durationSeconds, 0);
  const started = Object.keys(clips).length > 0;

  let cursor = 0;
  const rows = storyboard.scenes.map((scene) => {
    const start = cursor;
    cursor += scene.durationSeconds;
    return { scene, start, clip: clips[scene.id] as Clip | undefined };
  });

  const previewItems: PreviewItem[] = rows.flatMap(({ scene, start, clip }) =>
    clip?.status === "ready"
      ? [
          {
            sceneId: scene.id,
            number: scene.orderIndex + 1,
            start,
            durationSeconds: clip.durationSeconds,
            visualDescription: scene.visualDescription,
            narration: scene.narration,
            onScreenText: scene.onScreenText,
            previewUrl: clip.previewUrl,
          },
        ]
      : [],
  );

  return (
    <article className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-8">
      <header className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              Dari storyboard v{storyboard.version} · {storyboard.scenes.length} adegan ·{" "}
              {formatDuration(total)}
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight text-balance">
              {project.title}
            </h2>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/storyboard?proyek=${project.id}`}>
                <LayoutGridIcon />
                Storyboard
              </Link>
            </Button>
            <StubButton size="sm" message="Generate video belum tersambung.">
              <ClapperboardIcon />
              {started ? "Lanjutkan Generate" : "Generate Video"}
            </StubButton>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">{platformLabel[project.platform]}</Badge>
          <Badge variant="outline">Target {formatDuration(project.targetDuration)}</Badge>
        </div>

        <ClipProgress buckets={buckets} />
        <QueueSummary rows={rows} schedule={schedule} />
        {failedCount > 0 && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2"
          >
            <p className="text-sm">
              {failedCount} klip gagal. Adegan lain tetap jalan — render ulang yang gagal saja.
            </p>
            <RerenderButton projectId={project.id} size="sm" variant="outline">
              {failedCount > 1 ? `Render ulang ${failedCount} klip gagal` : "Render ulang klip gagal"}
            </RerenderButton>
          </div>
        )}
      </header>

      <FinalVideo project={project} board={board} ready={ready} total={buckets.length} />

      <ClipPreviewProvider items={previewItems} platform={project.platform}>
        <section aria-label="Klip per adegan" className="space-y-3">
          <h3 className="text-sm font-medium">
            Klip per adegan{" "}
            <span className="text-muted-foreground tabular-nums">({rows.length})</span>
          </h3>
          <ol className="space-y-2">
            {rows.map(({ scene, start, clip }) => (
              <li key={scene.id}>
                <ClipRow
                  projectId={project.id}
                  scene={scene}
                  clip={clip}
                  start={start}
                  platform={project.platform}
                  schedule={schedule[scene.id]}
                />
              </li>
            ))}
          </ol>
        </section>
      </ClipPreviewProvider>
    </article>
  );
}
