import { CheckIcon, CircleAlertIcon, Loader2Icon } from "lucide-react";

import { isJobActive } from "@/lib/jobs";
import type { AiJob, Storyline } from "@/lib/types";
import { cn } from "@/lib/utils";

type StepState = "done" | "current" | "running" | "failed" | "upcoming";

interface Step {
  label: string;
  state: StepState;
  /** Catatan kecil di bawah label, mis. "Fase 2". */
  note?: string;
}

/** Hitung posisi proyek di alur Ide → Storyline → Storyboard → Video. */
export function getProjectSteps(storyline: Storyline | null, job: AiJob | null): Step[] {
  const storylineState: StepState = storyline
    ? "done"
    : isJobActive(job)
      ? "running"
      : job?.status === "failed"
        ? "failed"
        : "current";

  return [
    { label: "Ide", state: "done" },
    { label: "Storyline", state: storylineState },
    { label: "Storyboard", state: storyline ? "current" : "upcoming", note: "Fase 2" },
    { label: "Video", state: "upcoming", note: "Fase 3" },
  ];
}

/** Langkah berikutnya dalam satu kalimat, sesuai posisi proyek. */
export function nextStepHint(storyline: Storyline | null, job: AiJob | null): string {
  if (isJobActive(job)) return "Storyline sedang disusun — tunggu sebentar.";
  if (!storyline && job?.status === "failed") return "Storyline gagal dibuat. Coba lagi di bawah.";
  if (!storyline) return "Langkah berikutnya: tekan Buat Storyline di bawah.";
  return "Storyline siap. Rapikan bila perlu, lalu lanjut ke storyboard.";
}

const dot: Record<StepState, string> = {
  done: "bg-primary text-primary-foreground border-primary",
  current: "border-primary text-foreground",
  running: "border-primary text-foreground",
  failed: "border-destructive bg-destructive/10 text-destructive",
  upcoming: "border-border text-muted-foreground",
};

export function ProjectSteps({
  storyline,
  job,
}: {
  storyline: Storyline | null;
  job: AiJob | null;
}) {
  const steps = getProjectSteps(storyline, job);

  return (
    <div className="space-y-2">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-2" aria-label="Alur proyek">
        {steps.map((step, i) => (
          <li key={step.label} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden className="h-px w-4 bg-border sm:w-6" />}
            <span
              className={cn(
                "flex items-center gap-1.5 text-xs",
                step.state === "upcoming" ? "text-muted-foreground" : "font-medium",
              )}
              aria-current={step.state === "current" || step.state === "running" ? "step" : undefined}
            >
              <span
                className={cn(
                  "grid size-5 place-items-center rounded-full border text-[10px] tabular-nums",
                  dot[step.state],
                )}
              >
                {step.state === "done" ? (
                  <CheckIcon className="size-3" />
                ) : step.state === "running" ? (
                  <Loader2Icon className="size-3 animate-spin" />
                ) : step.state === "failed" ? (
                  <CircleAlertIcon className="size-3" />
                ) : (
                  i + 1
                )}
              </span>
              {step.label}
              {step.note && step.state !== "done" && (
                <span className="font-normal text-muted-foreground/80">· {step.note}</span>
              )}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">{nextStepHint(storyline, job)}</p>
    </div>
  );
}
