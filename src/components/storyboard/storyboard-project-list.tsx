import { ProjectPicker, type ProjectPickerState } from "@/components/project-picker";
import type { StoryboardSummary } from "@/lib/data/storyboards";
import { formatDuration } from "@/lib/format";
import { isJobActive } from "@/lib/jobs";
import type { AiJob, ProjectSummary } from "@/lib/types";

/** Keadaan storyboard satu proyek, satu baris teks. */
function storyboardState(
  project: ProjectSummary,
  summary: StoryboardSummary | undefined,
  job: AiJob | undefined,
): ProjectPickerState {
  if (job && isJobActive(job)) {
    return {
      ready: false,
      text: job.status === "queued" ? "Storyboard menunggu…" : `Membuat storyboard ${job.progress}%`,
    };
  }
  if (summary) {
    const issues = [
      summary.incompleteCount > 0 && `${summary.incompleteCount} belum lengkap`,
      summary.failedCount > 0 && `${summary.failedCount} gagal`,
    ].filter(Boolean);
    return {
      ready: true,
      text: `${summary.sceneCount} adegan · ${formatDuration(summary.totalSeconds)}`,
      note: issues.length > 0 ? `Perlu perhatian: ${issues.join(" · ")}` : undefined,
      noteTone: summary.failedCount > 0 ? "destructive" : "muted",
    };
  }
  if (project.beatCount > 0) return { ready: false, text: "Belum ada storyboard" };
  return { ready: false, text: "Storyline belum dibuat" };
}

/** Kolom pilih proyek di halaman Storyboard. */
export function StoryboardProjectList({
  projects,
  summaries,
  jobs,
  selectedId,
}: {
  projects: ProjectSummary[];
  summaries: Map<string, StoryboardSummary>;
  /** Job storyboard terakhir tiap proyek. */
  jobs: Map<string, AiJob>;
  selectedId: string | null;
}) {
  const states = new Map(
    projects.map((p) => [p.id, storyboardState(p, summaries.get(p.id), jobs.get(p.id))]),
  );
  return (
    <ProjectPicker
      heading="Storyboard"
      countText={`${summaries.size} dari ${projects.length} proyek siap`}
      projects={projects}
      selectedId={selectedId}
      hrefBase="/storyboard"
      states={states}
    />
  );
}
