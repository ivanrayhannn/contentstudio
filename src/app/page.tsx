import { AppSidebar } from "@/components/app-sidebar";
import { JobWatcher } from "@/components/ruang-cerita/job-watcher";
import { EmptyWorkspace } from "@/components/ruang-cerita/empty-workspace";
import { ProjectDetail } from "@/components/ruang-cerita/project-detail";
import { ProjectList } from "@/components/ruang-cerita/project-list";
import { getProjectDetail, listProjects } from "@/lib/data/projects";
import { getSimulationSettings } from "@/lib/data/simulation";
import { isJobActive } from "@/lib/jobs";

export default async function RuangCeritaPage({
  searchParams,
}: {
  searchParams: Promise<{ proyek?: string }>;
}) {
  const { proyek } = await searchParams;
  const projects = await listProjects();
  const requested = proyek ? projects.find((p) => p.id === proyek) : undefined;
  const selectedId = requested?.id ?? projects[0]?.id ?? null;
  const notFound = !!proyek && !requested && projects.length > 0;
  const detail = selectedId ? await getProjectDetail(selectedId) : null;
  const settings = await getSimulationSettings();

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row">
      <AppSidebar active="Ruang Cerita" simulation={settings} />
      <ProjectList projects={projects} selectedId={selectedId} />
      <main className="min-w-0 flex-1 md:overflow-y-auto">
        {detail ? (
          <>
            {notFound && (
              <p
                role="status"
                className="mx-4 mt-4 rounded-lg border bg-muted/60 px-3 py-2 text-xs text-muted-foreground md:mx-8"
              >
                Proyek yang kamu buka tidak ditemukan (mungkin sudah dihapus). Menampilkan proyek
                terbaru.
              </p>
            )}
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
          <EmptyWorkspace />
        )}
      </main>
    </div>
  );
}
