import Link from "next/link";
import {
  AlertTriangleIcon,
  CheckIcon,
  ClapperboardIcon,
  LayoutGridIcon,
  Loader2Icon,
  PlayIcon,
  ScissorsIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClipPreviewProvider, type PreviewItem } from "@/components/video/clip-preview";
import { ClipRow } from "@/components/video/clip-row";
import { LiveStatus } from "@/components/video/clip-watcher";
import { GenerateButton } from "@/components/video/generate-button";
import { FinalVideoPlayer } from "@/components/video/final-video-player";
import { MergeButton } from "@/components/video/merge-button";
import { RerenderButton } from "@/components/video/rerender-button";
import type { VideoBoard as VideoBoardData } from "@/lib/data/videos";
import { isJobActive } from "@/lib/jobs";
import { isSceneIncomplete } from "@/lib/storyboard";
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

/** Tahap penggabungan tiruan menurut progres job render. */
const renderStages = [
  { label: "Menyusun klip sesuai urutan", until: 25 },
  { label: "Menambahkan narasi & teks", until: 55 },
  { label: "Menambahkan musik latar", until: 85 },
  { label: "Menyimpan video", until: 100 },
];

function RenderProgress({ progress }: { progress: number }) {
  const current = renderStages.findIndex((s) => progress < s.until);
  return (
    <div className="space-y-2" role="status">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5 font-medium">
          <Loader2Icon aria-hidden className="size-3.5 animate-spin" />
          Menggabungkan video…
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">{progress}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Progres penggabungan"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-700"
          style={{ width: `${progress}%` }}
        />
      </div>
      <ol className="grid gap-1 text-xs sm:grid-cols-2">
        {renderStages.map((stage, i) => {
          const done = current === -1 || i < current;
          return (
            <li
              key={stage.label}
              className={cn(
                "flex items-center gap-1.5",
                done || i === current ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {done ? (
                <CheckIcon aria-hidden className="size-3 text-primary" />
              ) : i === current ? (
                <Loader2Icon aria-hidden className="size-3 animate-spin" />
              ) : (
                <span aria-hidden className="size-3 rounded-full border" />
              )}
              {stage.label}
              <span className="sr-only">{done ? " (selesai)" : i === current ? " (berjalan)" : ""}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * Kartu video utuh: tombol gabung saat semua klip siap, progres penggabungan,
 * pesan gagal, atau pemutar hasil. Versi terakhir yang berhasil tetap bisa
 * diputar selama versi baru digabung atau bila penggabungan gagal.
 */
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
  const { video, renderJob, videoSegments, videoStale } = board;
  const rendering = isJobActive(renderJob);
  const failed = !rendering && video?.status === "failed";
  const playable = !!video && video.currentVersion > 0;
  const canMerge = total > 0 && ready === total;
  const shape = finalShape[project.platform];
  const stacked = playable && project.platform === "youtube";
  const waitingText = `${ready}/${total} klip siap`;

  const frame = playable ? (
    <FinalVideoPlayer
      title={project.title}
      version={video.currentVersion}
      previewUrl={video.previewUrl}
      segments={videoSegments}
      platform={project.platform}
      className={cn("group block shrink-0 rounded-lg", shape.large)}
    >
      <span className="relative grid size-full place-items-center overflow-hidden rounded-lg bg-neutral-900 text-white">
        <span
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgb(255_255_255/0.16),transparent_60%),linear-gradient(160deg,rgb(64_64_64),rgb(10_10_10))]"
        />
        <span className="relative grid size-12 place-items-center rounded-full bg-white/90 text-neutral-900 shadow transition-transform group-hover:scale-105">
          <PlayIcon aria-hidden className="size-5 translate-x-px fill-current" />
        </span>
        <span className="absolute right-2 bottom-2 rounded bg-black/60 px-1.5 py-0.5 text-xs tabular-nums">
          {formatDuration(video.durationSeconds)}
        </span>
      </span>
    </FinalVideoPlayer>
  ) : (
    <div
      className={cn(
        "grid shrink-0 place-items-center rounded-lg border bg-muted text-muted-foreground",
        shape.small,
      )}
    >
      {rendering ? (
        <Loader2Icon aria-hidden className="size-6 animate-spin" />
      ) : (
        <ClapperboardIcon aria-hidden className="size-6" />
      )}
    </div>
  );

  return (
    <section
      aria-label="Video utuh"
      className={cn("gap-4 rounded-xl border p-4", stacked ? "space-y-3" : "flex items-start")}
    >
      {frame}
      <div className="min-w-0 flex-1 space-y-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium">Video utuh</h3>
            {video && (
              <Badge variant={failed ? "destructive" : "secondary"}>
                {videoStatusLabel[rendering ? "rendering" : video.status]}
              </Badge>
            )}
          </div>
          {playable ? (
            <p className="text-sm text-muted-foreground">
              Versi {video.currentVersion} · {videoSegments.length} adegan ·{" "}
              {formatDuration(video.durationSeconds)} · diperbarui {formatDateTime(video.updatedAt)}
            </p>
          ) : (
            !rendering &&
            !failed && (
              <p className="text-sm text-muted-foreground text-pretty">
                Setelah semua klip siap, gabungkan jadi satu video: klip disusun sesuai urutan
                storyboard, lalu ditambah narasi, teks, dan musik latar.
              </p>
            )
          )}
        </div>

        {rendering && renderJob && (
          <>
            <RenderProgress progress={renderJob.progress} />
            {playable && (
              <p className="text-xs text-muted-foreground">
                Versi {video.currentVersion} tetap bisa diputar sampai versi baru selesai.
              </p>
            )}
          </>
        )}

        {failed && (
          <div
            role="alert"
            className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2"
          >
            <p className="flex items-start gap-1.5 text-sm">
              <AlertTriangleIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
              <span>
                Penggabungan gagal{renderJob?.errorMessage ? `: ${renderJob.errorMessage}` : "."}
                {playable && ` Versi ${video.currentVersion} masih tersedia.`}
              </span>
            </p>
            <MergeButton projectId={project.id} size="sm" variant="outline" disabled={!canMerge}>
              {canMerge ? "Coba gabung lagi" : `Coba gabung lagi (${waitingText})`}
            </MergeButton>
          </div>
        )}

        {!rendering && !failed && !playable && (
          <div className="flex flex-wrap items-center gap-2">
            <MergeButton projectId={project.id} size="sm" disabled={!canMerge}>
              Gabung jadi video
            </MergeButton>
            {!canMerge && (
              <span className="text-xs text-muted-foreground">
                {board.autoMerge ? "Digabung otomatis setelah semua klip siap" : "Menunggu klip"} ·{" "}
                {waitingText}
              </span>
            )}
          </div>
        )}

        {!rendering && !failed && playable && videoStale && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 px-3 py-2">
            <p className="text-sm text-pretty">
              Klip atau isi adegan berubah sejak versi {video.currentVersion} digabung.
              {!canMerge &&
                (board.autoMerge
                  ? ` Versi baru digabung otomatis setelah semua klip siap · ${waitingText}.`
                  : ` Menunggu klip · ${waitingText}.`)}
            </p>
            <MergeButton projectId={project.id} size="sm" variant="outline" disabled={!canMerge}>
              Gabung ulang
            </MergeButton>
          </div>
        )}

        {playable && (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/editor?proyek=${project.id}`}>
              <ScissorsIcon />
              Buka di Editor
            </Link>
          </Button>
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
  const missing = storyboard.scenes.filter((s) => !clips[s.id]);
  const working =
    buckets.some((b) => b === "queued" || b === "running") || isJobActive(board.renderJob);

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
            {missing.length > 0 && (
              <GenerateButton
                projectId={project.id}
                size="sm"
                disabled={missing.every(isSceneIncomplete)}
                title={
                  missing.every(isSceneIncomplete)
                    ? "Lengkapi deskripsi visual adegan di Storyboard dulu"
                    : undefined
                }
              >
                {started ? `Lanjutkan Generate (${missing.length} adegan)` : "Generate Video"}
              </GenerateButton>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">{platformLabel[project.platform]}</Badge>
          <Badge variant="outline">Target {formatDuration(project.targetDuration)}</Badge>
        </div>

        <ClipProgress buckets={buckets} />
        {working && (
          <div className="space-y-1">
            <QueueSummary rows={rows} schedule={schedule} />
            <LiveStatus active={working} />
          </div>
        )}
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
