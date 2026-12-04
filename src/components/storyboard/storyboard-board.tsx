import Link from "next/link";
import { BookOpenTextIcon, RefreshCwIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StubButton } from "@/components/ruang-cerita/stub-button";
import { SceneCard } from "@/components/storyboard/scene-card";
import { formatDateTime, formatDuration, formatTimecode, platformLabel } from "@/lib/format";
import type { Project, SceneStatus, Storyboard, Storyline } from "@/lib/types";
import { cn } from "@/lib/utils";

const segmentTone: Record<SceneStatus, string> = {
  pending: "bg-muted-foreground/25",
  queued: "bg-muted-foreground/45",
  rendered: "bg-primary",
  failed: "bg-destructive",
};

/** Garis waktu adegan: lebar tiap segmen sebanding dengan durasinya. */
function SceneTimeline({
  storyboard,
  target,
}: {
  storyboard: Storyboard;
  target: number;
}) {
  const total = storyboard.scenes.reduce((sum, s) => sum + s.durationSeconds, 0);
  const scale = Math.max(total, target);
  const over = total > target;

  return (
    <div className="space-y-1.5">
      <ol aria-label="Garis waktu adegan" className="flex h-6 gap-0.5 overflow-hidden rounded-md bg-muted">
        {storyboard.scenes.map((scene) => (
          <li
            key={scene.id}
            className={cn(
              "grid h-full min-w-0 place-items-center text-[10px] font-medium tabular-nums",
              segmentTone[scene.status],
              scene.status === "rendered" || scene.status === "failed"
                ? "text-primary-foreground"
                : "text-foreground/70",
            )}
            style={{ width: `${(scene.durationSeconds / scale) * 100}%` }}
            title={`Adegan ${scene.orderIndex + 1} · ${formatDuration(scene.durationSeconds)}`}
          >
            {scene.orderIndex + 1}
          </li>
        ))}
      </ol>
      <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>{formatTimecode(0)}</span>
        <span className={cn(over && "text-destructive")}>
          {formatDuration(total)} dari target {formatDuration(target)}
          {over && " — melebihi target"}
        </span>
      </div>
    </div>
  );
}

/** Papan adegan satu proyek: ringkasan, garis waktu, lalu kartu tiap adegan. */
export function StoryboardBoard({
  project,
  storyline,
  storyboard,
}: {
  project: Project;
  storyline: Storyline;
  storyboard: Storyboard;
}) {
  let cursor = 0;
  const timed = storyboard.scenes.map((scene) => {
    const start = cursor;
    cursor += scene.durationSeconds;
    return { scene, start };
  });
  const rendered = storyboard.scenes.filter((s) => s.status === "rendered").length;

  return (
    <article className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-8">
      <header className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              Storyboard dibuat {formatDateTime(storyboard.createdAt)}
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight text-balance">
              {project.title}
            </h2>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/?proyek=${project.id}`}>
                <BookOpenTextIcon />
                Storyline
              </Link>
            </Button>
            <StubButton
              variant="outline"
              size="sm"
              message="Membuat ulang storyboard belum tersambung."
            >
              <RefreshCwIcon />
              Buat Ulang
            </StubButton>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">{platformLabel[project.platform]}</Badge>
          <Badge variant="outline">Storyboard v{storyboard.version}</Badge>
          <Badge variant="outline">Dari storyline v{storyline.version}</Badge>
          <Badge variant="outline">
            {storyboard.scenes.length} adegan · {rendered} klip siap
          </Badge>
        </div>

        <SceneTimeline storyboard={storyboard} target={project.targetDuration} />
      </header>

      <ol className="space-y-3" aria-label="Daftar adegan">
        {timed.map(({ scene, start }) => (
          <li key={scene.id}>
            <SceneCard scene={scene} start={start} platform={project.platform} />
          </li>
        ))}
      </ol>
    </article>
  );
}
