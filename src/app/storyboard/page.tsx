import type { Metadata } from "next";

import { AppSidebar } from "@/components/app-sidebar";
import { StoryboardBoard } from "@/components/storyboard/storyboard-board";
import {
  StoryboardNeedsStoryline,
  StoryboardNoProjects,
  StoryboardNotGenerated,
} from "@/components/storyboard/storyboard-empty";
import { StoryboardProjectList } from "@/components/storyboard/storyboard-project-list";
import { getProjectDetail, listProjects } from "@/lib/data/projects";
import { getSimulationSettings } from "@/lib/data/simulation";
import {
  getStoryboardForStoryline,
  storyboardSummariesByProject,
} from "@/lib/data/storyboards";

export const metadata: Metadata = {
  title: "Storyboard · Studio Cerita",
};

export default async function StoryboardPage({
  searchParams,
}: {
  searchParams: Promise<{ proyek?: string }>;
}) {
  const { proyek } = await searchParams;
  const projects = await listProjects();
  const summaries = await storyboardSummariesByProject();
  const requested = proyek ? projects.find((p) => p.id === proyek) : undefined;
  // Tanpa pilihan: proyek terbaru yang sudah punya storyline, agar papan langsung berisi.
  const selected = requested ?? projects.find((p) => p.beatCount > 0) ?? projects[0];
  const notFound = !!proyek && !requested && projects.length > 0;
  const detail = selected ? await getProjectDetail(selected.id) : null;
  const storyboard = detail?.storyline
    ? await getStoryboardForStoryline(detail.storyline.id)
    : null;
  const settings = await getSimulationSettings();

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row">
      <AppSidebar active="Storyboard" simulation={settings} />
      <StoryboardProjectList
        projects={projects}
        summaries={summaries}
        selectedId={detail?.project.id ?? null}
      />
      <main className="min-w-0 flex-1 md:overflow-y-auto">
        {notFound && (
          <p
            role="status"
            className="mx-4 mt-4 rounded-lg border bg-muted/60 px-3 py-2 text-xs text-muted-foreground md:mx-8"
          >
            Proyek yang kamu buka tidak ditemukan (mungkin sudah dihapus).
          </p>
        )}
        {!detail ? (
          <StoryboardNoProjects />
        ) : !detail.storyline ? (
          <StoryboardNeedsStoryline project={detail.project} />
        ) : !storyboard ? (
          <StoryboardNotGenerated project={detail.project} storyline={detail.storyline} />
        ) : (
          <StoryboardBoard
            project={detail.project}
            storyline={detail.storyline}
            storyboard={storyboard}
          />
        )}
      </main>
    </div>
  );
}
