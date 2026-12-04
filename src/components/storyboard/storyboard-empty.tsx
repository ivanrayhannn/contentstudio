import Link from "next/link";
import { ArrowRightIcon, BookOpenTextIcon, LayoutGridIcon } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { GenerateStoryboardButton } from "@/components/storyboard/generate-storyboard-button";
import {
  StoryboardJobFailure,
  StoryboardJobProgress,
} from "@/components/storyboard/storyboard-job";
import { formatDuration } from "@/lib/format";
import { isJobActive } from "@/lib/jobs";
import type { AiJob, Project, Storyline } from "@/lib/types";

/** Belum ada proyek sama sekali. */
export function StoryboardNoProjects() {
  return (
    <EmptyState
      icon={LayoutGridIcon}
      title="Belum ada proyek untuk dibuat storyboard"
      body="Storyboard dibuat dari storyline. Mulai dengan menulis ide di Ruang Cerita."
    >
      <Button asChild>
        <Link href="/">
          <BookOpenTextIcon />
          Ke Ruang Cerita
        </Link>
      </Button>
    </EmptyState>
  );
}

/** Proyek dipilih, tapi storyline-nya belum ada. */
export function StoryboardNeedsStoryline({ project }: { project: Project }) {
  return (
    <EmptyState
      icon={LayoutGridIcon}
      title={`${project.title} belum punya storyline`}
      body="Storyboard memecah storyline jadi adegan. Buat storyline dulu di Ruang Cerita, lalu kembali ke sini."
    >
      <Button asChild>
        <Link href={`/?proyek=${project.id}`}>
          <BookOpenTextIcon />
          Buat Storyline
        </Link>
      </Button>
    </EmptyState>
  );
}

/** Storyline siap, storyboard belum dibuat (atau sedang/gagal dibuat). */
export function StoryboardNotGenerated({
  project,
  storyline,
  job,
}: {
  project: Project;
  storyline: Storyline;
  /** Job "Buat Storyboard" terakhir proyek. */
  job: AiJob | null;
}) {
  const total = storyline.beats.reduce((sum, b) => sum + b.durationEstimate, 0);
  const busy = isJobActive(job);
  const failed = job?.status === "failed";

  return (
    <EmptyState
      icon={LayoutGridIcon}
      title={`Pecah ${project.title} jadi adegan`}
      body={`Storyline v${storyline.version} (${storyline.beats.length} babak, sekitar ${formatDuration(total)}) akan dipecah jadi adegan 5–10 detik, masing-masing dengan deskripsi visual, narasi, dan teks di layar.`}
      status={
        job && busy ? (
          <StoryboardJobProgress job={job} />
        ) : job && failed ? (
          <StoryboardJobFailure projectId={project.id} job={job} />
        ) : undefined
      }
    >
      {!busy && !failed && (
        <GenerateStoryboardButton projectId={project.id} icon={<ArrowRightIcon />}>
          Buat Storyboard
        </GenerateStoryboardButton>
      )}
      <Button variant="ghost" asChild>
        <Link href={`/?proyek=${project.id}`}>Lihat storyline</Link>
      </Button>
    </EmptyState>
  );
}
