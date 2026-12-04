import type { Metadata } from "next";

import { AppSidebar } from "@/components/app-sidebar";
import { EditorNeedsVideo, EditorNoProjects } from "@/components/editor/editor-empty";
import { EditorProjectList } from "@/components/editor/editor-project-list";
import { VideoEditor } from "@/components/editor/video-editor";
import { getEditorBoard } from "@/lib/data/editor";
import { getProjectDetail, listProjects } from "@/lib/data/projects";
import { getSimulationSettings } from "@/lib/data/simulation";
import { videoSummariesByProject } from "@/lib/data/videos";

export const metadata: Metadata = {
  title: "Editor · Studio Cerita",
};

export default async function EditorPage({
  searchParams,
}: {
  searchParams: Promise<{ proyek?: string; versi?: string }>;
}) {
  const { proyek, versi } = await searchParams;
  const projects = await listProjects();
  const summaries = await videoSummariesByProject();
  const requested = proyek ? projects.find((p) => p.id === proyek) : undefined;
  // Tanpa pilihan: proyek terbaru yang sudah punya video utuh.
  const selected =
    requested ??
    projects.find((p) => (summaries.get(p.id)?.video?.currentVersion ?? 0) > 0) ??
    projects[0];
  const notFound = !!proyek && !requested && projects.length > 0;
  const detail = selected ? await getProjectDetail(selected.id) : null;
  const versionNumber = versi && /^\d+$/.test(versi) ? Number(versi) : undefined;
  const board = detail ? await getEditorBoard(detail.project.id, versionNumber) : null;
  const versionMissing = !!board && versionNumber !== undefined && board.version.versionNumber !== versionNumber;
  const settings = await getSimulationSettings();

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row">
      <AppSidebar active="Editor" simulation={settings} />
      <EditorProjectList
        projects={projects}
        summaries={summaries}
        selectedId={detail?.project.id ?? null}
      />
      <main className="min-w-0 flex-1 md:overflow-y-auto">
        {(notFound || versionMissing) && (
          <p
            role="status"
            className="mx-4 mt-4 rounded-lg border bg-muted/60 px-3 py-2 text-xs text-muted-foreground md:mx-6"
          >
            {notFound
              ? "Proyek yang kamu buka tidak ditemukan (mungkin sudah dihapus)."
              : `Versi ${versionNumber} tidak ditemukan — menampilkan versi terbaru.`}
          </p>
        )}
        {!detail ? (
          <EditorNoProjects />
        ) : !board ? (
          <EditorNeedsVideo
            project={detail.project}
            rendering={summaries.get(detail.project.id)?.rendering ?? false}
          />
        ) : (
          <VideoEditor key={`${detail.project.id}-${board.version.id}`} project={detail.project} board={board} />
        )}
      </main>
    </div>
  );
}
