import { PlusIcon } from "lucide-react";

import { AppSidebar } from "@/components/app-sidebar";
import { NewProjectDialog } from "@/components/ruang-cerita/new-project-dialog";
import { Button } from "@/components/ui/button";
import { ProjectDetail } from "@/components/ruang-cerita/project-detail";
import { ProjectList } from "@/components/ruang-cerita/project-list";
import { getProjectDetail, listProjects } from "@/lib/data/projects";

export default async function RuangCeritaPage({
  searchParams,
}: {
  searchParams: Promise<{ proyek?: string }>;
}) {
  const { proyek } = await searchParams;
  const projects = await listProjects();
  const selectedId =
    projects.find((p) => p.id === proyek)?.id ?? projects[0]?.id ?? null;
  const detail = selectedId ? await getProjectDetail(selectedId) : null;

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row">
      <AppSidebar active="Ruang Cerita" />
      <ProjectList projects={projects} selectedId={selectedId} />
      <main className="min-w-0 flex-1 md:overflow-y-auto">
        {detail ? (
          <ProjectDetail detail={detail} />
        ) : (
          <div className="grid h-full place-items-center p-8 text-center">
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Belum ada proyek. Mulai dengan menulis satu ide cerita.
              </p>
              <NewProjectDialog>
                <Button>
                  <PlusIcon />
                  Proyek Baru
                </Button>
              </NewProjectDialog>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
