import {
  CircleAlertIcon,
  CircleCheckIcon,
  ClockIcon,
  Loader2Icon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { jobStatusLabel } from "@/lib/format";
import type { AiJob } from "@/lib/types";
import { cn } from "@/lib/utils";

const icons = {
  queued: ClockIcon,
  running: Loader2Icon,
  done: CircleCheckIcon,
  failed: CircleAlertIcon,
} as const;

/** Badge kecil status job AI terakhir (dipakai di daftar proyek). */
export function JobStatusBadge({ job }: { job: AiJob }) {
  const Icon = icons[job.status];
  return (
    <Badge
      variant={job.status === "failed" ? "destructive" : "secondary"}
      className="gap-1"
    >
      <Icon className={cn("size-3", job.status === "running" && "animate-spin")} />
      {job.jobType === "storyline" ? "Storyline" : job.jobType} ·{" "}
      {jobStatusLabel[job.status]}
    </Badge>
  );
}

/** Bilah progres job yang sedang berjalan. */
export function JobProgress({ job }: { job: AiJob }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Loader2Icon className="size-3 animate-spin" />
          {jobStatusLabel[job.status]}
        </span>
        <span className="tabular-nums">{job.progress}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={job.progress}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${job.progress}%` }}
        />
      </div>
    </div>
  );
}
