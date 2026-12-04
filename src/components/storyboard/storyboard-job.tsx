import { CheckIcon, CircleAlertIcon, Loader2Icon, RefreshCwIcon } from "lucide-react";

import { JobProgress } from "@/components/ruang-cerita/job-status";
import { GenerateStoryboardButton } from "@/components/storyboard/generate-storyboard-button";
import { formatDateTime } from "@/lib/format";
import type { AiJob } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Tahap kerja penyusun storyboard; `until` = batas progres tahap itu. */
const STAGES = [
  { label: "Membaca storyline", until: 25 },
  { label: "Memecah babak jadi adegan 5–10 detik", until: 55 },
  { label: "Menulis visual, narasi & teks di layar", until: 85 },
  { label: "Merapikan durasi adegan", until: 100 },
] as const;

/**
 * Status proses "Buat Storyboard": bilah progres + tahap yang sedang dikerjakan.
 * `keptVersion` diisi bila storyboard lama tetap tampil selama Buat Ulang.
 */
export function StoryboardJobProgress({
  job,
  keptVersion,
  className,
}: {
  job: AiJob;
  keptVersion?: number;
  className?: string;
}) {
  const queued = job.status === "queued";
  const current = queued ? -1 : STAGES.findIndex((s) => job.progress < s.until);

  return (
    <section
      aria-label="Proses membuat storyboard"
      aria-live="polite"
      className={cn("space-y-4 rounded-xl border border-dashed p-4 md:p-5", className)}
    >
      <div className="space-y-1">
        <p className="font-medium">
          {queued
            ? "Menunggu giliran…"
            : keptVersion
              ? `Membuat storyboard v${keptVersion + 1}…`
              : "Storyboard sedang dibuat…"}
        </p>
        <p className="text-sm text-muted-foreground text-pretty">
          {keptVersion
            ? `Versi ${keptVersion} tetap bisa dibaca sampai versi baru siap.`
            : "Kamu bisa pindah halaman, prosesnya tetap berjalan."}
        </p>
      </div>

      <JobProgress job={job} />

      <ol className="space-y-1.5 text-sm">
        {STAGES.map((stage, i) => {
          const done = !queued && (current === -1 || i < current);
          const active = i === current;
          return (
            <li
              key={stage.label}
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex items-center gap-2",
                !done && !active && "text-muted-foreground",
                active && "font-medium",
              )}
            >
              <span className="grid size-4 shrink-0 place-items-center">
                {done ? (
                  <CheckIcon className="size-3.5 text-primary" />
                ) : active ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <span className="size-1.5 rounded-full bg-muted-foreground/40" />
                )}
              </span>
              {stage.label}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Job storyboard gagal: pesan error + Coba Lagi. */
export function StoryboardJobFailure({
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
            {keptVersion ? "Storyboard baru gagal dibuat" : "Storyboard gagal dibuat"}
          </p>
          <p className="text-sm text-pretty">
            {job.errorMessage ?? "Terjadi kesalahan saat memproses."}
          </p>
          <p className="text-xs text-muted-foreground">
            Berhenti di {job.progress}%
            {job.finishedAt && ` · ${formatDateTime(job.finishedAt)}`}
            {keptVersion && ` · versi ${keptVersion} tetap aman`}
          </p>
        </div>
      </div>
      <GenerateStoryboardButton
        projectId={projectId}
        size={keptVersion ? "sm" : "default"}
        variant={keptVersion ? "outline" : "default"}
        icon={<RefreshCwIcon />}
      >
        Coba Lagi
      </GenerateStoryboardButton>
    </div>
  );
}
