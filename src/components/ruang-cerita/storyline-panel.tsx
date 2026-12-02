import { SparklesIcon } from "lucide-react";

import { GenerateStorylineButton } from "@/components/ruang-cerita/generate-storyline-button";
import { JobFailure } from "@/components/ruang-cerita/job-failure";
import { JobProgress } from "@/components/ruang-cerita/job-status";
import { StorylineBody } from "@/components/ruang-cerita/storyline-body";
import { formatDateTime } from "@/lib/format";
import { isJobActive } from "@/lib/jobs";
import type { AiJob, Project, Storyline } from "@/lib/types";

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
    return <JobFailure projectId={projectId} job={job} />;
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

  const heading = (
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
  );

  return (
    <section aria-labelledby="storyline-heading" className="space-y-4">
      {!storyline ? (
        <>
          {heading}
          <EmptyStoryline projectId={project.id} job={latestJob} />
        </>
      ) : (
        <StorylineBody
          key={storyline.id}
          projectId={project.id}
          storyline={storyline}
          targetDuration={project.targetDuration}
          busy={busy}
          heading={heading}
          notices={
            latestJob && busy ? (
              <div className="space-y-3 rounded-xl border border-dashed p-4">
                <p className="text-sm">
                  Menyusun <span className="font-medium">versi {storyline.version + 1}</span>…
                  versi sekarang tetap tersimpan.
                </p>
                <JobProgress job={latestJob} />
              </div>
            ) : latestJob?.status === "failed" ? (
              <JobFailure projectId={project.id} job={latestJob} keptVersion={storyline.version} />
            ) : null
          }
        />
      )}
    </section>
  );
}
