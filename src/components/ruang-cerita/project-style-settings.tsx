"use client";

import { useState, useTransition } from "react";
import { CheckIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";

import { updateProjectStyleAction } from "@/app/actions/projects";
import { StoryStylePicker } from "@/components/ruang-cerita/story-style-picker";

/** Gaya bahasa & durasi di detail proyek — tersimpan otomatis saat dipilih. */
export function ProjectStyleSettings({
  projectId,
  tone: initialTone,
  targetDuration: initialDuration,
  hasStoryline,
}: {
  projectId: string;
  tone: string;
  targetDuration: number;
  hasStoryline: boolean;
}) {
  const [tone, setTone] = useState(initialTone);
  const [duration, setDuration] = useState(initialDuration);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function save(next: { tone: string; targetDuration: number }) {
    const previous = { tone, duration };
    setTone(next.tone);
    setDuration(next.targetDuration);
    setSaved(false);
    startTransition(async () => {
      const result = await updateProjectStyleAction(projectId, next);
      if (result.ok) {
        setSaved(true);
      } else {
        setTone(previous.tone);
        setDuration(previous.duration);
        toast.error("Gagal menyimpan", { description: result.error });
      }
    });
  }

  return (
    <section aria-labelledby="style-heading" className="space-y-4 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="style-heading" className="font-heading text-sm font-semibold">
            Gaya & durasi
          </h3>
          <p className="text-xs text-muted-foreground">
            {hasStoryline
              ? "Berlaku saat storyline dibuat ulang."
              : "Dipakai saat storyline disusun."}
          </p>
        </div>
        <span className="flex h-5 items-center gap-1 text-xs text-muted-foreground" aria-live="polite">
          {pending ? (
            <>
              <Loader2Icon className="size-3 animate-spin" /> Menyimpan…
            </>
          ) : saved ? (
            <>
              <CheckIcon className="size-3" /> Tersimpan
            </>
          ) : null}
        </span>
      </div>

      <StoryStylePicker
        idPrefix={`style-${projectId}`}
        tone={tone}
        duration={duration}
        onToneChange={(t) => save({ tone: t, targetDuration: duration })}
        onDurationChange={(d) => save({ tone, targetDuration: d })}
      />
    </section>
  );
}
