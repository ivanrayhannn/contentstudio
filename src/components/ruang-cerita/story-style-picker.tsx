"use client";

import { formatDuration } from "@/lib/format";
import { DURATION_OPTIONS, TONE_OPTIONS } from "@/lib/story-options";
import { cn } from "@/lib/utils";

const chip =
  "cursor-pointer rounded-full border px-3 py-1 text-sm transition-colors select-none hover:bg-muted has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-disabled:cursor-not-allowed has-disabled:opacity-50";

/**
 * Pemilih gaya bahasa & durasi target. Memakai radio native (bisa dipakai
 * di dalam `<form>` lewat `name="tone"` / `name="targetDuration"`, dan
 * dinavigasi dengan tombol panah).
 */
export function StoryStylePicker({
  tone,
  duration,
  onToneChange,
  onDurationChange,
  idPrefix,
  disabled,
  errors,
}: {
  tone: string;
  duration: number;
  onToneChange: (tone: string) => void;
  onDurationChange: (seconds: number) => void;
  /** Membedakan grup radio bila ada lebih dari satu pemilih di halaman. */
  idPrefix: string;
  disabled?: boolean;
  errors?: { tone?: string; targetDuration?: string };
}) {
  const hint = TONE_OPTIONS.find((t) => t.value === tone)?.hint;

  return (
    <div className="space-y-4">
      <fieldset className="space-y-2" disabled={disabled}>
        <legend className="mb-2 text-sm font-medium">Gaya bahasa</legend>
        <div className="flex flex-wrap gap-1.5">
          {TONE_OPTIONS.map((option) => (
            <label key={option.value} className={chip} title={option.hint}>
              <input
                type="radio"
                name="tone"
                value={option.value}
                checked={tone === option.value}
                onChange={() => onToneChange(option.value)}
                className="sr-only"
                id={`${idPrefix}-tone-${option.value}`}
              />
              {option.value}
            </label>
          ))}
        </div>
        <p
          className={cn("text-xs text-muted-foreground", errors?.tone && "text-destructive")}
          aria-live="polite"
        >
          {errors?.tone ?? hint ?? "Pilih nuansa cerita."}
        </p>
      </fieldset>

      <fieldset className="space-y-2" disabled={disabled}>
        <legend className="mb-2 text-sm font-medium">Durasi target</legend>
        <div className="flex flex-wrap gap-1.5">
          {DURATION_OPTIONS.map((seconds) => (
            <label key={seconds} className={cn(chip, "tabular-nums")}>
              <input
                type="radio"
                name="targetDuration"
                value={seconds}
                checked={duration === seconds}
                onChange={() => onDurationChange(seconds)}
                className="sr-only"
                id={`${idPrefix}-duration-${seconds}`}
              />
              {formatDuration(seconds)}
            </label>
          ))}
        </div>
        {errors?.targetDuration && (
          <p className="text-xs text-destructive">{errors.targetDuration}</p>
        )}
      </fieldset>
    </div>
  );
}
