"use client";

import { useEffect, useRef, useState } from "react";
import { PauseIcon, PlayIcon, RotateCcwIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatTimecode } from "@/lib/format";
import type { Platform, TextPosition } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Pemutar SIMULASI untuk klip/video tiruan yang belum punya berkas: memutar
 * rangkaian adegan menurut durasinya, menampilkan deskripsi visual, teks di
 * layar, dan narasi sebagai teks. Dipakai pratinjau klip, video utuh, dan editor.
 */

/** Ukuran panggung per platform. */
export const stageShape: Record<Platform, string> = {
  youtube: "aspect-video w-full",
  tiktok: "aspect-[9/16] h-[min(58dvh,520px)]",
  reels: "aspect-[9/16] h-[min(58dvh,520px)]",
};

/** Satu potongan yang diputar. */
export interface PlayerSegment {
  /** Kunci unik potongan. */
  sceneId: string;
  /** Nomor adegan (1-based). */
  number: number;
  durationSeconds: number;
  visualDescription: string;
  narration: string;
  onScreenText: string;
}

/** Teks di layar berbasis waktu (menggantikan teks per adegan bila diberikan). */
export interface PlayerOverlay {
  id: string;
  text: string;
  start: number;
  duration: number;
  position: TextPosition;
}

/** Detik awal tiap potongan + total durasi. */
export function segmentOffsets(segments: { durationSeconds: number }[]) {
  const offsets: number[] = [];
  let total = 0;
  for (const seg of segments) {
    offsets.push(total);
    total += seg.durationSeconds;
  }
  return { offsets, duration: total };
}

/** Indeks potongan yang tampil pada detik `time`. */
export function segmentAt(offsets: number[], time: number): number {
  let index = 0;
  while (index < offsets.length - 1 && time >= offsets[index + 1]) index++;
  return index;
}

/**
 * Jam pemutar: posisi (detik) yang maju sendiri selama diputar, berhenti di
 * akhir. Bisa dipakai bersama beberapa komponen (panggung, timeline).
 */
export function useSequenceClock(duration: number, autoPlay = true) {
  const [time, setTimeState] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  // Posisi terkini untuk loop animasi (state saja bisa tertinggal satu frame).
  const timeRef = useRef(0);

  function setTime(value: number) {
    const clamped = Math.max(0, Math.min(duration, value));
    timeRef.current = clamped;
    setTimeState(clamped);
  }

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const next = Math.min(duration, timeRef.current + (last === null ? 0 : (now - last) / 1000));
      last = now;
      timeRef.current = next;
      setTimeState(next);
      if (next >= duration) {
        setPlaying(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, duration]);

  // Durasi memendek (mis. klip dipotong) → posisi ikut dipangkas.
  const current = Math.min(time, duration);
  const ended = duration > 0 && current >= duration;

  function toggle() {
    if (ended) {
      setTime(0);
      setPlaying(true);
    } else {
      setPlaying((p) => !p);
    }
  }

  return { time: current, setTime, playing, setPlaying, toggle, ended, duration };
}

export type SequenceClock = ReturnType<typeof useSequenceClock>;

const overlayPosition: Record<TextPosition, string> = {
  top: "top-[28%]",
  center: "top-1/2 -translate-y-1/2",
  bottom: "bottom-[24%]",
};

/** Panggung pemutar: gambar adegan yang tampil pada posisi jam. */
export function SequenceStage({
  segments,
  clock,
  platform,
  label = "Simulasi",
  overlays,
  className,
}: {
  segments: PlayerSegment[];
  clock: SequenceClock;
  platform: Platform;
  /** Teks kecil di pojok kanan atas bingkai. */
  label?: string;
  /** Teks di layar berbasis waktu; bila ada, teks per adegan diabaikan. */
  overlays?: PlayerOverlay[];
  className?: string;
}) {
  const { offsets } = segmentOffsets(segments);
  const { time, playing, ended, toggle } = clock;
  const index = segmentAt(offsets, time);
  const item = segments[index];
  const sequence = segments.length > 1;

  if (!item) {
    return (
      <div
        className={cn(
          "grid place-items-center rounded-lg bg-neutral-900 text-sm text-white/70",
          stageShape[platform],
          className,
        )}
      >
        Belum ada klip
      </div>
    );
  }

  const local = time - offsets[index];
  const ratio = item.durationSeconds > 0 ? Math.min(1, local / item.durationSeconds) : 0;
  // Narasi muncul sedikit setelah adegan mulai, seperti subtitle.
  const showNarration = item.narration && ratio >= 0.08;
  const texts = overlays
    ? overlays.filter((o) => time >= o.start && time < o.start + o.duration)
    : item.onScreenText
      ? [{ id: "scene", text: item.onScreenText, position: "bottom" as const }]
      : [];

  return (
    <div
      role="img"
      aria-label={`Simulasi adegan ${item.number}: ${item.visualDescription || "tanpa deskripsi visual"}`}
      onClick={toggle}
      className={cn(
        "relative cursor-pointer overflow-hidden rounded-lg bg-neutral-900 text-white select-none",
        stageShape[platform],
        className,
      )}
    >
      <div
        key={item.sceneId}
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgb(255_255_255/0.16),transparent_60%),linear-gradient(160deg,rgb(64_64_64),rgb(10_10_10))] motion-safe:animate-in motion-safe:fade-in motion-reduce:!scale-100"
        style={{ transform: `scale(${1 + 0.08 * ratio})` }}
      />
      <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-3">
        <Badge variant="secondary" className="bg-white/15 text-white tabular-nums">
          Adegan {item.number}
          {sequence && ` · ${index + 1}/${segments.length}`}
        </Badge>
        <span className="text-[10px] tracking-wide text-white/60 uppercase">{label}</span>
      </div>
      {/* Pengganti gambar klip: deskripsi visual, diringkas agar tidak menabrak teks di layar. */}
      <p className="absolute inset-x-5 top-12 line-clamp-3 text-center text-[11px] leading-relaxed text-white/60 text-pretty sm:text-xs">
        {item.visualDescription || "Belum ada deskripsi visual"}
      </p>
      {texts.map((t) => (
        <p
          key={t.id}
          className={cn(
            "absolute inset-x-4 text-center font-heading text-lg font-semibold text-balance drop-shadow sm:text-2xl",
            overlayPosition[t.position],
          )}
        >
          {t.text}
        </p>
      ))}
      {showNarration && (
        <p className="absolute inset-x-4 bottom-4 text-center text-sm text-pretty">
          <span className="rounded bg-black/60 box-decoration-clone px-1.5 py-0.5 leading-relaxed">
            {item.narration}
          </span>
        </p>
      )}
      {!playing && (
        // Di pojok, supaya teks di tengah layar tetap terbaca saat dijeda.
        <span
          aria-hidden
          className="absolute right-3 bottom-3 grid size-10 place-items-center rounded-full bg-black/55 backdrop-blur-sm"
        >
          {ended ? <RotateCcwIcon className="size-5" /> : <PlayIcon className="size-5 translate-x-px" />}
        </span>
      )}
    </div>
  );
}

/** Tombol putar/jeda + penggeser posisi + kode waktu. */
export function PlayerControls({
  clock,
  markers = [],
  currentLabel,
}: {
  clock: SequenceClock;
  /** Detik batas antar potongan, ditandai di bawah penggeser. */
  markers?: number[];
  /** Keterangan posisi untuk pembaca layar, mis. "adegan 3". */
  currentLabel?: string;
}) {
  const { time, setTime, playing, ended, toggle, duration } = clock;
  return (
    <div className="flex items-center gap-3">
      <Button
        variant="outline"
        size="icon-sm"
        onClick={toggle}
        aria-label={ended ? "Putar ulang" : playing ? "Jeda" : "Putar"}
      >
        {ended ? <RotateCcwIcon /> : playing ? <PauseIcon /> : <PlayIcon />}
      </Button>
      <div className="relative flex flex-1 items-center">
        <input
          type="range"
          min={0}
          max={duration}
          step={0.1}
          value={time}
          onChange={(e) => setTime(Number(e.target.value))}
          aria-label="Posisi pratinjau"
          aria-valuetext={`${formatTimecode(time)} dari ${formatTimecode(duration)}${currentLabel ? `, ${currentLabel}` : ""}`}
          className="h-1.5 w-full cursor-pointer accent-primary"
        />
        {markers.length > 0 && duration > 0 && (
          <span aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-1.5 h-1">
            {markers.map((offset) => (
              <span
                key={offset}
                className="absolute h-1 w-px bg-muted-foreground/50"
                style={{ left: `${(offset / duration) * 100}%` }}
              />
            ))}
          </span>
        )}
      </div>
      <span className="w-20 text-right text-xs text-muted-foreground tabular-nums">
        {formatTimecode(Math.floor(time))} / {formatTimecode(duration)}
      </span>
    </div>
  );
}

/** Pemutar lengkap: panggung + kontrol (+ lompat per adegan bila rangkaian). */
export function SimulatedPlayer({
  segments,
  platform,
  label,
}: {
  segments: PlayerSegment[];
  platform: Platform;
  label?: string;
}) {
  const { offsets, duration } = segmentOffsets(segments);
  const clock = useSequenceClock(duration);
  const index = segmentAt(offsets, clock.time);
  const sequence = segments.length > 1;

  return (
    <div className="space-y-3">
      <div className="flex justify-center">
        <SequenceStage segments={segments} clock={clock} platform={platform} label={label} />
      </div>
      <PlayerControls
        clock={clock}
        markers={sequence ? offsets.slice(1) : []}
        currentLabel={sequence ? `adegan ${segments[index]?.number}` : undefined}
      />
      {sequence && (
        <ol aria-label="Lompat ke adegan" className="flex flex-wrap gap-1">
          {segments.map((seg, i) => (
            <li key={seg.sceneId}>
              <Button
                variant={i === index ? "secondary" : "ghost"}
                size="xs"
                aria-current={i === index || undefined}
                onClick={() => clock.setTime(offsets[i])}
                className="tabular-nums"
              >
                {seg.number}
              </Button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
