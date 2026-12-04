"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { MusicIcon } from "lucide-react";

import type { SequenceClock } from "@/components/sequence-player";
import { formatDuration, formatTimecode } from "@/lib/format";
import type { EditState, MusicTrack } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Lebar satu detik di timeline (px). */
export const PX_PER_SECOND = 14;
const LABEL_WIDTH = "w-16 sm:w-20";

export type EditorSelection = { kind: "clip"; id: string } | { kind: "text"; id: string } | null;

/** Durasi terpakai satu klip setelah dipotong. */
export const clipLength = (c: { trimStart: number; trimEnd: number }) =>
  Math.max(0, c.trimEnd - c.trimStart);

function Ruler({ duration }: { duration: number }) {
  const seconds = Math.ceil(duration);
  return (
    <div aria-hidden className="relative h-6 border-b text-[10px] text-muted-foreground">
      {Array.from({ length: seconds + 1 }, (_, s) => (
        <span
          key={s}
          className={cn("absolute bottom-0 w-px bg-border", s % 5 === 0 ? "h-2.5" : "h-1.5")}
          style={{ left: s * PX_PER_SECOND }}
        >
          {s % 5 === 0 && (
            <span className="absolute bottom-3 left-1 tabular-nums">{formatTimecode(s)}</span>
          )}
        </span>
      ))}
    </div>
  );
}

function TrackLabel({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "sticky left-0 z-20 flex shrink-0 items-center border-r bg-background px-2 text-xs font-medium text-muted-foreground",
        LABEL_WIDTH,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Timeline editor: penggaris waktu, jalur Video (klip), Teks, Narasi, Musik,
 * dan playhead yang mengikuti pemutar. Klik jalur untuk pindah posisi; klik
 * klip/teks untuk memilihnya.
 */
export function EditorTimeline({
  state,
  music,
  clock,
  selection,
  onSelect,
}: {
  state: EditState;
  music: MusicTrack | null;
  clock: SequenceClock;
  selection: EditorSelection;
  onSelect: (selection: EditorSelection) => void;
}) {
  const { duration, time } = clock;
  const width = Math.max(1, duration) * PX_PER_SECOND;
  const scroller = useRef<HTMLDivElement>(null);
  const playhead = time * PX_PER_SECOND;

  // Saat diputar, jaga playhead tetap terlihat (geser timeline per layar).
  useEffect(() => {
    const el = scroller.current;
    if (!el || !clock.playing) return;
    const labelWidth = el.querySelector<HTMLElement>("[data-lane-start]")?.offsetLeft ?? 0;
    const visibleStart = el.scrollLeft;
    const visibleEnd = el.scrollLeft + el.clientWidth - labelWidth;
    if (playhead < visibleStart || playhead > visibleEnd - 24) {
      el.scrollTo({ left: Math.max(0, playhead - 24) });
    }
  }, [playhead, clock.playing]);

  function seekFromPointer(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    clock.setTime((e.clientX - rect.left) / PX_PER_SECOND);
  }

  let cursor = 0;
  const placed = state.clips.map((clip) => {
    const start = cursor;
    cursor += clipLength(clip);
    return { clip, start, length: clipLength(clip) };
  });

  return (
    <section aria-label="Timeline" className="rounded-xl border">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2 text-xs">
        <h3 className="font-medium">Timeline</h3>
        <span className="text-muted-foreground tabular-nums">
          {state.clips.length} klip · {state.texts.length} teks · {formatDuration(duration)}
        </span>
      </div>
      <div ref={scroller} className="overflow-x-auto overscroll-x-contain">
        <div
          className="relative min-w-full [--label-w:4rem] sm:[--label-w:5rem]"
          style={{ width: `calc(${width}px + var(--label-w) + 1rem)` }}
        >
          {/* Penggaris */}
          <div className="flex">
            <TrackLabel>
              <span className="sr-only">Waktu</span>
            </TrackLabel>
            <div data-lane-start className="relative flex-1 cursor-pointer" onPointerDown={seekFromPointer}>
              <Ruler duration={duration} />
            </div>
          </div>

          {/* Jalur video */}
          <div className="flex border-b">
            <TrackLabel>Video</TrackLabel>
            <div className="relative flex-1 py-1.5" onPointerDown={seekFromPointer}>
              <ol aria-label="Klip di timeline" className="flex" style={{ width }}>
                {placed.map(({ clip, start, length }) => {
                  const selected = selection?.kind === "clip" && selection.id === clip.id;
                  const playing = time >= start && time < start + length;
                  return (
                    <li key={clip.id} className="shrink-0 pr-0.5" style={{ width: length * PX_PER_SECOND }}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        aria-label={`Klip adegan ${clip.sceneNumber}, ${formatTimecode(start)}–${formatTimecode(start + length)}`}
                        onClick={() => {
                          onSelect(selected ? null : { kind: "clip", id: clip.id });
                          clock.setTime(start);
                        }}
                        className={cn(
                          "flex h-14 w-full flex-col justify-between overflow-hidden rounded-md border bg-muted px-1.5 py-1 text-left text-[11px] outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                          playing && "border-primary/50 bg-primary/10",
                          selected && "border-primary ring-2 ring-primary/60",
                        )}
                      >
                        <span className="truncate font-medium">Adegan {clip.sceneNumber}</span>
                        <span className="truncate text-muted-foreground tabular-nums">
                          {formatDuration(length)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>

          {/* Jalur teks */}
          <div className="flex border-b">
            <TrackLabel>Teks</TrackLabel>
            <div className="relative h-10 flex-1" onPointerDown={seekFromPointer}>
              <ul aria-label="Teks di layar" className="contents">
                {state.texts.map((t) => {
                  const selected = selection?.kind === "text" && selection.id === t.id;
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        aria-label={`Teks "${t.text}", ${formatTimecode(t.start)}–${formatTimecode(t.start + t.duration)}`}
                        onClick={() => {
                          onSelect(selected ? null : { kind: "text", id: t.id });
                          clock.setTime(t.start);
                        }}
                        className={cn(
                          "absolute top-1.5 flex h-7 items-center overflow-hidden rounded border border-amber-500/40 bg-amber-500/15 px-1.5 text-[11px] whitespace-nowrap outline-none hover:bg-amber-500/25 focus-visible:ring-3 focus-visible:ring-ring/50 dark:text-amber-100",
                          selected && "ring-2 ring-primary/60",
                        )}
                        style={{
                          left: t.start * PX_PER_SECOND,
                          width: Math.max(t.duration * PX_PER_SECOND - 2, 18),
                        }}
                      >
                        <span className="truncate">{t.text}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Jalur narasi */}
          <div className="flex border-b">
            <TrackLabel>Narasi</TrackLabel>
            <div className="relative flex-1 py-1.5" onPointerDown={seekFromPointer}>
              <div className="flex" style={{ width }}>
                {placed.map(({ clip, length }) => (
                  <div
                    key={clip.id}
                    className="shrink-0 pr-0.5"
                    style={{ width: length * PX_PER_SECOND }}
                    title={clip.narration || "Tanpa narasi"}
                  >
                    <div
                      className={cn(
                        "flex h-7 items-center overflow-hidden rounded border px-1.5 text-[11px] whitespace-nowrap",
                        clip.narration
                          ? "border-sky-500/40 bg-sky-500/10 dark:text-sky-100"
                          : "border-dashed text-muted-foreground",
                      )}
                      style={{ opacity: 0.35 + (state.audio.narrationVolume / 100) * 0.65 }}
                    >
                      <span className="truncate">{clip.narration || "—"}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Jalur musik */}
          <div className="flex">
            <TrackLabel>Musik</TrackLabel>
            <div className="relative flex-1 py-1.5" onPointerDown={seekFromPointer}>
              <div style={{ width }}>
                {music ? (
                  <div
                    className="flex h-7 items-center rounded border border-violet-500/40 bg-violet-500/10 px-1.5 text-[11px] whitespace-nowrap dark:text-violet-100"
                    style={{ opacity: 0.35 + (state.audio.musicVolume / 100) * 0.65 }}
                  >
                    {/* Label menempel di kiri saat timeline digulir. */}
                    <span className="sticky left-[calc(var(--label-w)+0.375rem)] flex min-w-0 items-center gap-1.5">
                      <MusicIcon aria-hidden className="size-3 shrink-0" />
                      <span className="truncate">
                        {music.title} · volume {state.audio.musicVolume}%
                      </span>
                    </span>
                  </div>
                ) : (
                  <div className="flex h-7 items-center rounded border border-dashed px-1.5 text-[11px] text-muted-foreground">
                    Tanpa musik latar
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Playhead */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 z-30 w-px bg-primary"
            style={{ left: `calc(var(--label-w) + ${playhead}px)` }}
          >
            <span className="absolute top-0 -left-1 size-2 rotate-45 bg-primary" />
          </div>
        </div>
      </div>
    </section>
  );
}
