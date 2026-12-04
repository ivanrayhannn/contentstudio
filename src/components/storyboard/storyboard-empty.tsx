import Link from "next/link";
import { ArrowRightIcon, BookOpenTextIcon, LayoutGridIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { StubButton } from "@/components/ruang-cerita/stub-button";
import { formatDuration } from "@/lib/format";
import type { Project, Storyline } from "@/lib/types";

function EmptyShell({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: React.ReactNode;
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
      <div className="flex flex-wrap gap-2">{children}</div>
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

/** Storyline siap, storyboard belum dibuat. */
export function StoryboardNotGenerated({
  project,
  storyline,
}: {
  project: Project;
  storyline: Storyline;
}) {
  const total = storyline.beats.reduce((sum, b) => sum + b.durationEstimate, 0);
  return (
    <EmptyShell
      title={`Pecah ${project.title} jadi adegan`}
      body={`Storyline v${storyline.version} (${storyline.beats.length} babak, sekitar ${formatDuration(total)}) akan dipecah jadi adegan 5–10 detik, masing-masing dengan deskripsi visual, narasi, dan teks di layar.`}
    >
      <StubButton message="Membuat storyboard belum tersambung.">
        Buat Storyboard
        <ArrowRightIcon />
      </StubButton>
      <Button variant="ghost" asChild>
        <Link href={`/?proyek=${project.id}`}>Lihat storyline</Link>
      </Button>
    </EmptyShell>
  );
}
