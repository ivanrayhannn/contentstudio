import {
  CircleAlertIcon,
  PencilLineIcon,
  RefreshCwIcon,
  SparklesIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { GenerateStorylineButton } from "@/components/ruang-cerita/generate-storyline-button";
import { JobProgress } from "@/components/ruang-cerita/job-status";
import { StubButton } from "@/components/ruang-cerita/stub-button";
import { beatLabel, formatDateTime, formatDuration } from "@/lib/format";
import { isJobActive } from "@/lib/jobs";
import type { AiJob, BeatLabel, Project, Storyline } from "@/lib/types";
import { cn } from "@/lib/utils";

const beatTone: Record<BeatLabel, string> = {
  hook: "bg-beat-hook",
  konflik: "bg-beat-konflik",
  penutup: "bg-beat-penutup",
};

/** Bilah durasi: porsi tiap babak terhadap durasi target proyek. */
function DurationBar({
  storyline,
  target,
}: {
  storyline: Storyline;
  target: number;
}) {
  const total = storyline.beats.reduce((sum, b) => sum + b.durationEstimate, 0);
  const scale = Math.max(total, target);
  const over = total > target;

  return (
    <div className="space-y-1.5">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted">
        {storyline.beats.map((beat) => (
          <div
            key={beat.id}
            className={cn("h-full first:rounded-l-full last:rounded-r-full", beatTone[beat.label])}
            style={{ width: `${(beat.durationEstimate / scale) * 100}%` }}
            title={`${beatLabel[beat.label]} · ${formatDuration(beat.durationEstimate)}`}
          />
        ))}
      </div>
      <p className={cn("text-xs text-muted-foreground", over && "text-destructive")}>
        Perkiraan {formatDuration(total)} dari target {formatDuration(target)}
        {over && " — melebihi target"}
      </p>
    </div>
  );
}

function EmptyStoryline({ projectId, job }: { projectId: string; job: AiJob | null }) {
  if (job && isJobActive(job)) {
    return (
      <div className="space-y-4 rounded-xl border border-dashed p-6">
        <div>
          <p className="font-medium">Storyline sedang disusun…</p>
          <p className="text-sm text-muted-foreground">
            AI memecah ide jadi babak pembuka, konflik, dan penutup. Kamu bisa
            pindah halaman, prosesnya tetap berjalan.
          </p>
        </div>
        <JobProgress job={job} />
      </div>
    );
  }

  if (job?.status === "failed") {
    return (
      <div className="space-y-4 rounded-xl border border-destructive/30 bg-destructive/5 p-6">
        <div className="flex gap-3">
          <CircleAlertIcon className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>
            <p className="font-medium">Storyline gagal dibuat</p>
            <p className="text-sm text-muted-foreground">{job.errorMessage}</p>
          </div>
        </div>
        <GenerateStorylineButton projectId={projectId} icon={<RefreshCwIcon />}>
          Coba Lagi
        </GenerateStorylineButton>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-dashed p-6 text-center">
      <div>
        <p className="font-medium">Belum ada storyline</p>
        <p className="text-sm text-muted-foreground">
          Ubah ide di atas menjadi cerita per babak dalam satu klik.
        </p>
      </div>
      <GenerateStorylineButton projectId={projectId} icon={<SparklesIcon />}>
        Buat Storyline
      </GenerateStorylineButton>
    </div>
  );
}

export function StorylinePanel({
  project,
  storyline,
  latestJob,
}: {
  project: Project;
  storyline: Storyline | null;
  latestJob: AiJob | null;
}) {
  const busy = isJobActive(latestJob);
  const regenerateFailed = !!storyline && latestJob?.status === "failed";

  return (
    <section aria-labelledby="storyline-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id="storyline-heading" className="font-heading text-base font-semibold">
            Storyline
          </h3>
          {storyline && (
            <p className="text-xs text-muted-foreground">
              Versi {storyline.version} · dibuat {formatDateTime(storyline.createdAt)}
            </p>
          )}
        </div>
        {storyline && (
          <div className="flex gap-2">
            <StubButton
              variant="outline"
              size="sm"
              disabled={busy}
              message="Editor storyline belum tersambung."
            >
              <PencilLineIcon />
              Edit
            </StubButton>
            <GenerateStorylineButton
              projectId={project.id}
              variant="outline"
              size="sm"
              disabled={busy}
              icon={<RefreshCwIcon />}
            >
              Buat Ulang
            </GenerateStorylineButton>
          </div>
        )}
      </div>

      {!storyline ? (
        <EmptyStoryline projectId={project.id} job={latestJob} />
      ) : (
        <>
          {busy && latestJob && (
            <div className="space-y-3 rounded-xl border border-dashed p-4">
              <p className="text-sm">
                Menyusun <span className="font-medium">versi {storyline.version + 1}</span>…
                versi sekarang tetap tersimpan.
              </p>
              <JobProgress job={latestJob} />
            </div>
          )}
          {regenerateFailed && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
              <CircleAlertIcon className="size-4 shrink-0 text-destructive" />
              <p className="min-w-0 flex-1 text-sm">
                Versi baru gagal dibuat.{" "}
                <span className="text-muted-foreground">{latestJob?.errorMessage}</span>
              </p>
              <GenerateStorylineButton
                projectId={project.id}
                size="sm"
                variant="outline"
                icon={<RefreshCwIcon />}
              >
                Coba Lagi
              </GenerateStorylineButton>
            </div>
          )}
          <p className="text-sm leading-relaxed text-pretty">{storyline.summary}</p>
          <DurationBar storyline={storyline} target={project.targetDuration} />

          <ol className="space-y-3">
            {storyline.beats.map((beat, i) => (
              <li
                key={beat.id}
                className="grid grid-cols-[auto_1fr] gap-x-3 rounded-xl border bg-card p-4"
              >
                <span
                  aria-hidden
                  className={cn("mt-1.5 size-2 rounded-full", beatTone[beat.label])}
                />
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      {i + 1}. {beatLabel[beat.label]}
                    </span>
                    <Badge variant="outline" className="tabular-nums">
                      ±{formatDuration(beat.durationEstimate)}
                    </Badge>
                  </div>
                  <p className="text-sm leading-relaxed text-pretty">{beat.content}</p>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
