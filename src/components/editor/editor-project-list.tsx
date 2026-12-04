import { ProjectPicker, type ProjectPickerState } from "@/components/project-picker";
import type { VideoSummary } from "@/lib/data/videos";
import { formatDuration } from "@/lib/format";
import type { ProjectSummary } from "@/lib/types";

function editorState(project: ProjectSummary, summary: VideoSummary | undefined): ProjectPickerState {
  if (!summary) {
    return {
      ready: false,
      text: project.beatCount > 0 ? "Belum ada storyboard" : "Storyline belum dibuat",
    };
  }
  const video = summary.video;
  if (video && video.currentVersion > 0) {
    return {
      ready: true,
      text: `Versi ${video.currentVersion} · ${formatDuration(video.durationSeconds)}`,
      note: summary.rendering ? "Versi baru sedang digabung" : undefined,
      noteTone: "muted",
    };
  }
  if (summary.rendering) return { ready: false, text: "Menggabungkan video…" };
  return { ready: false, text: `Belum ada video utuh · ${summary.readyClips}/${summary.sceneCount} klip siap` };
}

/** Kolom pilih proyek di halaman Editor. */
export function EditorProjectList({
  projects,
  summaries,
  selectedId,
}: {
  projects: ProjectSummary[];
  summaries: Map<string, VideoSummary>;
  selectedId: string | null;
}) {
  const editable = [...summaries.values()].filter((s) => (s.video?.currentVersion ?? 0) > 0).length;
  return (
    <ProjectPicker
      heading="Editor"
      countText={`${editable} dari ${projects.length} proyek bisa diedit`}
      projects={projects}
      selectedId={selectedId}
      hrefBase="/editor"
      states={new Map(projects.map((p) => [p.id, editorState(p, summaries.get(p.id))]))}
    />
  );
}
