import type { ReactNode } from "react";

import { beatLabel, formatDuration, formatTimecode } from "@/lib/format";
import type { BeatLabel, StoryBeat, Storyline } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Warna penanda tiap jenis babak (token di globals.css). */
export const beatTone: Record<BeatLabel, string> = {
  hook: "bg-beat-hook",
  konflik: "bg-beat-konflik",
  penutup: "bg-beat-penutup",
};

const beatBorder: Record<BeatLabel, string> = {
  hook: "border-beat-hook",
  konflik: "border-beat-konflik",
  penutup: "border-beat-penutup",
};

interface TimedBeat extends StoryBeat {
  /** Detik mulai, dihitung dari durasi poin-poin sebelumnya. */
  start: number;
  end: number;
}

export interface Act {
  label: BeatLabel;
  beats: TimedBeat[];
  start: number;
  end: number;
}

/**
 * Kelompokkan poin berurutan (sudah diurutkan `orderIndex`) menjadi babak:
 * poin bersebelahan dengan label sama masuk satu babak.
 */
export function groupIntoActs(beats: StoryBeat[]): Act[] {
  const acts: Act[] = [];
  let cursor = 0;
  for (const beat of beats) {
    const timed = { ...beat, start: cursor, end: cursor + beat.durationEstimate };
    cursor = timed.end;
    const last = acts.at(-1);
    if (last && last.label === beat.label) {
      last.beats.push(timed);
      last.end = timed.end;
    } else {
      acts.push({ label: beat.label, beats: [timed], start: timed.start, end: timed.end });
    }
  }
  return acts;
}

/**
 * Storyline per babak: berlabel, berurutan, dengan rentang waktu tiap poin.
 * Slot opsional untuk mode sunting: `renderContent` (ganti teks poin),
 * `renderActions` (tombol di kanan atas poin), `renderActFooter` (di bawah babak).
 */
export function StorylineActs({
  beats,
  renderContent,
  renderActions,
  renderActFooter,
}: {
  beats: StoryBeat[];
  renderContent?: (beat: StoryBeat) => ReactNode;
  renderActions?: (beat: StoryBeat, position: { index: number; total: number }) => ReactNode;
  renderActFooter?: (act: Act) => ReactNode;
}) {
  const acts = groupIntoActs(beats);
  let point = 0;

  return (
    <ol className="space-y-6" aria-label="Babak storyline">
      {acts.map((act, actIndex) => (
        <li key={act.beats[0].id} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h4 className="flex items-center gap-2 text-sm font-semibold">
              <span aria-hidden className={cn("size-2.5 rounded-full", beatTone[act.label])} />
              <span className="text-muted-foreground">Babak {actIndex + 1}</span>
              <span>{beatLabel[act.label]}</span>
            </h4>
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatTimecode(act.start)}–{formatTimecode(act.end)} ·{" "}
              {formatDuration(act.end - act.start)}
              {act.beats.length > 1 && ` · ${act.beats.length} poin`}
            </span>
          </div>

          <ol className={cn("space-y-2 border-l-2 pl-4", beatBorder[act.label])}>
            {act.beats.map((beat) => {
              point += 1;
              return (
                <li key={beat.id} className="rounded-xl border bg-card p-4">
                  <div className="mb-1.5 flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                    <span className="font-medium text-foreground">#{point}</span>
                    <span>
                      {formatTimecode(beat.start)}–{formatTimecode(beat.end)}
                    </span>
                    <span aria-hidden>·</span>
                    <span>±{formatDuration(beat.durationEstimate)}</span>
                    {renderActions && (
                      <span className="ml-auto flex items-center gap-0.5">
                        {renderActions(beat, { index: point - 1, total: beats.length })}
                      </span>
                    )}
                  </div>
                  {renderContent ? (
                    renderContent(beat)
                  ) : beat.content ? (
                    <p className="text-sm leading-relaxed text-pretty">{beat.content}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">Belum ada isi.</p>
                  )}
                </li>
              );
            })}
          </ol>
          {renderActFooter && <div className="pl-4">{renderActFooter(act)}</div>}
        </li>
      ))}
    </ol>
  );
}

/** Legenda warna babak untuk bilah durasi. */
export function BeatLegend({ labels }: { labels: BeatLabel[] }) {
  const unique = [...new Set(labels)];
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {unique.map((label) => (
        <li key={label} className="flex items-center gap-1.5">
          <span aria-hidden className={cn("size-2 rounded-full", beatTone[label])} />
          {beatLabel[label]}
        </li>
      ))}
    </ul>
  );
}

/** Bilah durasi: porsi tiap babak terhadap durasi target proyek. */
export function DurationBar({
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
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className={cn("text-xs text-muted-foreground", over && "text-destructive")}>
          Perkiraan {formatDuration(total)} dari target {formatDuration(target)}
          {over && " — melebihi target"}
        </p>
        <BeatLegend labels={storyline.beats.map((b) => b.label)} />
      </div>
    </div>
  );
}
