import Link from "next/link";
import { BookOpenTextIcon, ClapperboardIcon, LayoutGridIcon } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import type { Project } from "@/lib/types";

export function VideoNoProjects() {
  return (
    <EmptyState
      icon={ClapperboardIcon}
      title="Belum ada proyek untuk dibuat video"
      body="Video dibuat dari adegan storyboard. Mulai dengan menulis ide di Ruang Cerita."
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

/** Proyek belum punya storyboard (atau storyline) — video belum bisa dibuat. */
export function VideoNeedsStoryboard({
  project,
  hasStoryline,
}: {
  project: Project;
  hasStoryline: boolean;
}) {
  return hasStoryline ? (
    <EmptyState
      icon={ClapperboardIcon}
      title={`${project.title} belum punya storyboard`}
      body="Setiap klip video dibuat dari satu adegan. Pecah storyline jadi adegan dulu di Storyboard."
    >
      <Button asChild>
        <Link href={`/storyboard?proyek=${project.id}`}>
          <LayoutGridIcon />
          Buat Storyboard
        </Link>
      </Button>
    </EmptyState>
  ) : (
    <EmptyState
      icon={ClapperboardIcon}
      title={`${project.title} belum punya storyline`}
      body="Urutannya: storyline → storyboard → video. Mulai dari storyline di Ruang Cerita."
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
