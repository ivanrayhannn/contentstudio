import { PlusIcon } from "lucide-react";

import { AppSidebar } from "@/components/app-sidebar";
import { JobWatcher } from "@/components/ruang-cerita/job-watcher";
import { NewProjectDialog } from "@/components/ruang-cerita/new-project-dialog";
import { Button } from "@/components/ui/button";
import { ProjectDetail } from "@/components/ruang-cerita/project-detail";
import { ProjectList } from "@/components/ruang-cerita/project-list";
import { getProjectDetail, listProjects } from "@/lib/data/projects";
import { getSimulationSettings } from "@/lib/data/storyline-jobs";
import { isJobActive } from "@/lib/jobs";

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
  const settings = await getSimulationSettings();

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row">
      <AppSidebar active="Ruang Cerita" simulateFailures={settings.failJobs} />
      <ProjectList projects={projects} selectedId={selectedId} />
      <main className="min-w-0 flex-1 md:overflow-y-auto">
        {detail ? (
          <>
            <JobWatcher
              key={detail.project.id}
              job={detail.latestJob}
              otherJobsActive={projects.some(
                (p) => p.id !== detail.project.id && isJobActive(p.latestJob),
              )}
            />
            <ProjectDetail detail={detail} />
          </>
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
