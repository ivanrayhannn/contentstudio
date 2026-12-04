import { ProjectPicker, type ProjectPickerState } from "@/components/project-picker";
import type { VideoSummary } from "@/lib/data/videos";
import { videoStatusLabel } from "@/lib/format";
import type { ProjectSummary } from "@/lib/types";

function videoState(project: ProjectSummary, summary: VideoSummary | undefined): ProjectPickerState {
  if (!summary) {
    return {
      ready: false,
      text: project.beatCount > 0 ? "Belum ada storyboard" : "Storyline belum dibuat",
    };
  }
  if (summary.activeClips > 0) {
    return {
      ready: false,
      text: `Membuat klip… ${summary.readyClips}/${summary.sceneCount} siap`,
      note: summary.failedClips > 0 ? `${summary.failedClips} klip gagal` : undefined,
      noteTone: "destructive",
    };
  }
  const video = summary.video;
  if (summary.rendering) {
    return { ready: false, text: "Menggabungkan video…" };
  }
  if (video?.status === "failed") {
    return {
      ready: video.currentVersion > 0,
      text: video.currentVersion > 0 ? `Video v${video.currentVersion} siap` : "Belum ada video",
      note: "Penggabungan gagal",
      noteTone: "destructive",
    };
  }
  if (video) {
    return {
      ready: video.status === "ready",
      text: `Video v${video.currentVersion} ${videoStatusLabel[video.status].toLowerCase()}`,
    };
  }
  if (summary.sceneCount > 0 && summary.readyClips === summary.sceneCount) {
    return { ready: false, text: "Semua klip siap · belum digabung" };
  }
  return {
    ready: false,
    text:
      summary.readyClips === 0 && summary.failedClips === 0
        ? `${summary.sceneCount} adegan · belum di-generate`
        : `${summary.readyClips}/${summary.sceneCount} klip siap`,
    note: summary.failedClips > 0 ? `${summary.failedClips} klip gagal` : undefined,
    noteTone: "destructive",
  };
}

/** Kolom pilih proyek di halaman Generate Video. */
export function VideoProjectList({
  projects,
  summaries,
  selectedId,
}: {
  projects: ProjectSummary[];
  summaries: Map<string, VideoSummary>;
  selectedId: string | null;
}) {
  const withVideo = [...summaries.values()].filter((s) => (s.video?.currentVersion ?? 0) > 0).length;
  return (
    <ProjectPicker
      heading="Video"
      countText={`${withVideo} dari ${projects.length} proyek punya video`}
      projects={projects}
      selectedId={selectedId}
      hrefBase="/video"
      states={new Map(projects.map((p) => [p.id, videoState(p, summaries.get(p.id))]))}
    />
  );
}
