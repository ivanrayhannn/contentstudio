import { CircleAlertIcon, RefreshCwIcon } from "lucide-react";

import { GenerateStorylineButton } from "@/components/ruang-cerita/generate-storyline-button";
import { formatDateTime } from "@/lib/format";
import type { AiJob } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Penjelasan job yang gagal + tombol Coba Lagi.
 * `keptVersion` diisi bila storyline lama masih ada (gagal saat Buat Ulang).
 */
export function JobFailure({
  projectId,
  job,
  keptVersion,
  className,
}: {
  projectId: string;
  job: AiJob;
  keptVersion?: number;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "space-y-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4 md:p-5",
        className,
      )}
    >
      <div className="flex gap-3">
        <CircleAlertIcon className="mt-0.5 size-5 shrink-0 text-destructive" />
        <div className="min-w-0 space-y-1">
          <p className="font-medium">
            {keptVersion ? "Versi baru gagal dibuat" : "Storyline gagal dibuat"}
          </p>
          <p className="text-sm text-pretty">{job.errorMessage ?? "Terjadi kesalahan saat memproses."}</p>
          <p className="text-xs text-muted-foreground">
            Berhenti di {job.progress}%
            {job.finishedAt && ` · ${formatDateTime(job.finishedAt)}`}
            {keptVersion && ` · versi ${keptVersion} tetap aman`}
          </p>
        </div>
      </div>

      <div
        aria-hidden
        className="h-1.5 overflow-hidden rounded-full bg-destructive/15"
      >
        <div className="h-full rounded-full bg-destructive" style={{ width: `${job.progress}%` }} />
      </div>

      <GenerateStorylineButton
        projectId={projectId}
        retryJobId={job.id}
        size={keptVersion ? "sm" : "default"}
        variant={keptVersion ? "outline" : "default"}
        icon={<RefreshCwIcon />}
      >
        Coba Lagi
      </GenerateStorylineButton>
    </div>
  );
}
