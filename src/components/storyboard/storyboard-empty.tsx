import Link from "next/link";
import { ArrowRightIcon, BookOpenTextIcon, LayoutGridIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { GenerateStoryboardButton } from "@/components/storyboard/generate-storyboard-button";
import {
  StoryboardJobFailure,
  StoryboardJobProgress,
} from "@/components/storyboard/storyboard-job";
import { formatDuration } from "@/lib/format";
import { isJobActive } from "@/lib/jobs";
import type { AiJob, Project, Storyline } from "@/lib/types";

function EmptyShell({
  title,
  body,
  children,
  status,
}: {
  title: string;
  body: string;
  children?: React.ReactNode;
  /** Panel status job (progres / gagal) di bawah teks. */
  status?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center gap-5 p-6 md:p-10">
      <span className="grid size-10 place-items-center rounded-xl border bg-muted text-muted-foreground">
        <LayoutGridIcon className="size-5" />
      </span>
      <div className="space-y-2">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-balance">{title}</h2>
        <p className="text-sm text-muted-foreground text-pretty">{body}</p>
      </div>
      {status}
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

/** Belum ada proyek sama sekali. */
export function StoryboardNoProjects() {
  return (
    <EmptyShell
      title="Belum ada proyek untuk dibuat storyboard"
      body="Storyboard dibuat dari storyline. Mulai dengan menulis ide di Ruang Cerita."
    >
      <Button asChild>
        <Link href="/">
          <BookOpenTextIcon />
          Ke Ruang Cerita
        </Link>
      </Button>
    </EmptyShell>
  );
}

/** Proyek dipilih, tapi storyline-nya belum ada. */
export function StoryboardNeedsStoryline({ project }: { project: Project }) {
  return (
    <EmptyShell
      title={`${project.title} belum punya storyline`}
      body="Storyboard memecah storyline jadi adegan. Buat storyline dulu di Ruang Cerita, lalu kembali ke sini."
    >
      <Button asChild>
        <Link href={`/?proyek=${project.id}`}>
          <BookOpenTextIcon />
          Buat Storyline
        </Link>
      </Button>
    </EmptyShell>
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
    <EmptyShell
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
    </EmptyShell>
  );
}
