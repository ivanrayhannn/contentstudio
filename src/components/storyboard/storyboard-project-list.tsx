import Link from "next/link";

import type { StoryboardSummary } from "@/lib/data/storyboards";
import { formatDuration, platformLabel } from "@/lib/format";
import { isJobActive } from "@/lib/jobs";
import type { AiJob, ProjectSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Keadaan storyboard satu proyek, satu baris teks. */
function storyboardState(
  project: ProjectSummary,
  summary: StoryboardSummary | undefined,
  job: AiJob | undefined,
) {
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
      issues: issues.join(" · "),
      failed: summary.failedCount > 0,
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
  return (
    <section
      aria-label="Pilih proyek"
      className="flex min-h-0 flex-col border-b md:w-72 md:shrink-0 md:border-r md:border-b-0"
    >
      <div className="flex items-baseline gap-2 border-b p-4">
        <h1 className="font-heading text-lg font-semibold tracking-tight">Storyboard</h1>
        <span className="text-xs text-muted-foreground tabular-nums">
          {summaries.size} dari {projects.length} proyek siap
        </span>
      </div>

      <ul className="max-h-[35dvh] min-h-0 flex-1 overflow-y-auto p-2 md:max-h-none">
        {projects.map((p) => {
          const selected = p.id === selectedId;
          const state = storyboardState(p, summaries.get(p.id), jobs.get(p.id));
          return (
            <li key={p.id}>
              <Link
                href={`/storyboard?proyek=${p.id}`}
                scroll={false}
                aria-current={selected ? "true" : undefined}
                className={cn(
                  "block space-y-1 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted",
                  selected && "bg-muted",
                )}
              >
                <span className="block truncate text-sm font-medium">{p.title}</span>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span
                    aria-hidden
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      state.ready ? "bg-primary" : "bg-muted-foreground/40",
                    )}
                  />
                  {state.text}
                  <span aria-hidden>·</span>
                  {platformLabel[p.platform]}
                </span>
                {"issues" in state && state.issues && (
                  <span
                    className={cn(
                      "block pl-3 text-xs",
                      state.failed ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    Perlu perhatian: {state.issues}
                  </span>
                )}
              </Link>
            </li>
          );
        })}

        {projects.length === 0 && (
          <li className="px-3 py-6 text-sm text-muted-foreground">Belum ada proyek.</li>
        )}
      </ul>
    </section>
  );
}
