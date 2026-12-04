import type { Metadata } from "next";

import { AppSidebar } from "@/components/app-sidebar";
import { ClipWatcher } from "@/components/video/clip-watcher";
import { VideoBoard } from "@/components/video/video-board";
import { VideoNeedsStoryboard, VideoNoProjects } from "@/components/video/video-empty";
import { VideoProjectList } from "@/components/video/video-project-list";
import { getProjectDetail, listProjects } from "@/lib/data/projects";
import { getSimulationSettings } from "@/lib/data/simulation";
import { getVideoBoard, videoSummariesByProject } from "@/lib/data/videos";

export const metadata: Metadata = {
  title: "Video · Studio Cerita",
};

export default async function VideoPage({
  searchParams,
}: {
  searchParams: Promise<{ proyek?: string }>;
}) {
  const { proyek } = await searchParams;
  const projects = await listProjects();
  const summaries = await videoSummariesByProject();
  const requested = proyek ? projects.find((p) => p.id === proyek) : undefined;
  // Tanpa pilihan: proyek terbaru yang sudah punya storyboard.
  const selected = requested ?? projects.find((p) => summaries.has(p.id)) ?? projects[0];
  const notFound = !!proyek && !requested && projects.length > 0;
  const detail = selected ? await getProjectDetail(selected.id) : null;
  const board = detail?.storyline
    ? await getVideoBoard(detail.project.id, detail.storyline.id)
    : null;
  const settings = await getSimulationSettings();

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row">
      <AppSidebar active="Video" simulation={settings} />
      <VideoProjectList
        projects={projects}
        summaries={summaries}
        selectedId={detail?.project.id ?? null}
      />
      <main className="min-w-0 flex-1 md:overflow-y-auto">
        <ClipWatcher
          key={detail?.project.id ?? "none"}
          projectId={detail?.project.id ?? ""}
          autoMerge={board?.autoMerge ?? false}
          anyActive={[...summaries.values()].some((s) => s.activeClips > 0 || s.rendering)}
          render={
            board?.renderJob && board.video
              ? {
                  jobId: board.renderJob.id,
                  status: board.renderJob.status,
                  version: board.video.currentVersion,
                  errorMessage: board.renderJob.errorMessage,
                }
              : null
          }
          clips={
            board
              ? board.storyboard.scenes.flatMap((scene) => {
                  const clip = board.clips[scene.id];
                  return clip
                    ? [
                        {
                          id: clip.id,
                          sceneId: scene.id,
                          sceneNumber: scene.orderIndex + 1,
                          status: clip.status,
                          errorMessage: clip.errorMessage,
                        },
                      ]
                    : [];
                })
              : []
          }
        />
        {notFound && (
          <p
            role="status"
            className="mx-4 mt-4 rounded-lg border bg-muted/60 px-3 py-2 text-xs text-muted-foreground md:mx-8"
          >
            Proyek yang kamu buka tidak ditemukan (mungkin sudah dihapus).
          </p>
        )}
        {!detail ? (
          <VideoNoProjects />
        ) : !board ? (
          <VideoNeedsStoryboard project={detail.project} hasStoryline={!!detail.storyline} />
        ) : (
          <VideoBoard project={detail.project} board={board} />
        )}
      </main>
    </div>
  );
}
