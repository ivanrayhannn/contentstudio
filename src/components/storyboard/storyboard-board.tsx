import Link from "next/link";
import { BookOpenTextIcon, ClapperboardIcon, RefreshCwIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GenerateStoryboardButton } from "@/components/storyboard/generate-storyboard-button";
import { SceneList } from "@/components/storyboard/scene-list";
import {
  StoryboardJobFailure,
  StoryboardJobProgress,
} from "@/components/storyboard/storyboard-job";
import { isJobActive } from "@/lib/jobs";
import { formatDateTime, platformLabel } from "@/lib/format";
import type { StoryboardStorageStatus } from "@/lib/data/storyboards";
import type { AiJob, Project, Storyboard, Storyline } from "@/lib/types";

/** Papan adegan satu proyek: ringkasan, garis waktu, lalu kartu tiap adegan. */
export function StoryboardBoard({
  project,
  storyline,
  storyboard,
  job,
  storage,
}: {
  project: Project;
  storyline: Storyline;
  storyboard: Storyboard;
  /** Job "Buat Storyboard" terakhir proyek (Buat Ulang). */
  job: AiJob | null;
  /** Keadaan penyimpanan lokal papan. */
  storage: StoryboardStorageStatus;
}) {
  const busy = isJobActive(job);
  // Gagal hanya relevan bila lebih baru dari storyboard yang tampil.
  const failed =
    job?.status === "failed" && Date.parse(job.createdAt) > Date.parse(storyboard.createdAt);
  const rendered = storyboard.scenes.filter((s) => s.status === "rendered").length;

  return (
    <article className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-8">
      <header className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              Storyboard dibuat {formatDateTime(storyboard.createdAt)}
              {storage.savedAt && ` · tersimpan di komputer ${formatDateTime(storage.savedAt)}`}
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
            <GenerateStoryboardButton
              projectId={project.id}
              busy={busy}
              variant="outline"
              size="sm"
              icon={<RefreshCwIcon />}
            >
              {busy ? "Sedang membuat…" : "Buat Ulang"}
            </GenerateStoryboardButton>
            <Button size="sm" asChild>
              <Link href={`/video?proyek=${project.id}`}>
                <ClapperboardIcon />
                Ke Video
              </Link>
            </Button>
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

        {job && busy && <StoryboardJobProgress job={job} keptVersion={storyboard.version} />}
        {job && failed && (
          <StoryboardJobFailure projectId={project.id} job={job} keptVersion={storyboard.version} />
        )}
      </header>

      <SceneList
        key={storyboard.id}
        storyboardId={storyboard.id}
        storageError={storage.error}
        scenes={storyboard.scenes}
        platform={project.platform}
        target={project.targetDuration}
        locked={busy}
      />
    </article>
  );
}
