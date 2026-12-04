"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDuration, formatTimecode } from "@/lib/format";
import type { Platform } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Data satu klip siap yang bisa dipratinjau. */
export interface PreviewItem {
  sceneId: string;
  /** Nomor adegan (1-based). */
  number: number;
  /** Detik mulai adegan dalam video utuh. */
  start: number;
  durationSeconds: number;
  visualDescription: string;
  narration: string;
  onScreenText: string;
  /** URL berkas yang bisa diputar; `null` → pemutar simulasi. */
  previewUrl: string | null;
}

const PreviewContext = createContext<((sceneId: string) => void) | null>(null);

const stageShape: Record<Platform, string> = {
  youtube: "aspect-video w-full",
  tiktok: "aspect-[9/16] h-[min(58dvh,520px)]",
  reels: "aspect-[9/16] h-[min(58dvh,520px)]",
};

/**
 * Pemegang dialog pratinjau untuk satu halaman: tombol pratinjau di tiap baris
 * (`PreviewTrigger`) membuka dialog ini, dan dialog bisa berpindah antar klip siap.
 */
export function ClipPreviewProvider({
  items,
  platform,
  children,
}: {
  /** Klip siap, urut menurut adegan. */
  items: PreviewItem[];
  platform: Platform;
  children: ReactNode;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const index = items.findIndex((i) => i.sceneId === openId);
  const item = index >= 0 ? items[index] : null;
  const prev = index > 0 ? items[index - 1] : null;
  const next = index >= 0 && index < items.length - 1 ? items[index + 1] : null;

  return (
    <PreviewContext.Provider value={setOpenId}>
      {children}
      <Dialog open={!!item} onOpenChange={(open) => !open && setOpenId(null)}>
        <DialogContent className="sm:max-w-2xl">
          {item && (
            <>
              <DialogHeader>
                <DialogTitle>Pratinjau adegan {item.number}</DialogTitle>
                <DialogDescription>
                  {formatTimecode(item.start)}–{formatTimecode(item.start + item.durationSeconds)} ·{" "}
                  {formatDuration(item.durationSeconds)}
                  {!item.previewUrl && " · pemutar simulasi (klip tiruan belum punya berkas video)"}
                </DialogDescription>
              </DialogHeader>

              <ClipPlayer key={item.sceneId} item={item} platform={platform} />

              <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!prev}
                  onClick={() => prev && setOpenId(prev.sceneId)}
                  aria-label={prev ? `Klip sebelumnya: adegan ${prev.number}` : "Tidak ada klip sebelumnya"}
                >
                  <ChevronLeftIcon />
                  {prev ? `Adegan ${prev.number}` : "Sebelumnya"}
                </Button>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {index + 1} dari {items.length} klip siap
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!next}
                  onClick={() => next && setOpenId(next.sceneId)}
                  aria-label={next ? `Klip berikutnya: adegan ${next.number}` : "Tidak ada klip berikutnya"}
                >
                  {next ? `Adegan ${next.number}` : "Berikutnya"}
                  <ChevronRightIcon />
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </PreviewContext.Provider>
  );
}

/** Tombol pembuka pratinjau satu klip. `children` = isi tombol (mis. bingkai klip). */
export function PreviewTrigger({
  sceneId,
  label,
  className,
  children,
}: {
  sceneId: string;
  /** Label aksesibel, mis. "Putar pratinjau adegan 3". */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const open = useContext(PreviewContext);
  if (!open) return <>{children}</>;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => open(sceneId)}
      className={cn(
        "rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Pemutar klip: `<video>` bila berkasnya tersedia, selain itu pemutar simulasi. */
function ClipPlayer({ item, platform }: { item: PreviewItem; platform: Platform }) {
  if (item.previewUrl) {
    return (
      <div className="flex justify-center">
        <video
          src={item.previewUrl}
          controls
          autoPlay
          playsInline
          className={cn("rounded-lg bg-black", stageShape[platform])}
        />
      </div>
    );
  }
  return <SimulatedPlayer segments={[item]} platform={platform} />;
}

/** Satu potongan yang diputar pemutar simulasi. */
export type PlayerSegment = Pick<
  PreviewItem,
  "sceneId" | "number" | "durationSeconds" | "visualDescription" | "narration" | "onScreenText"
>;

/**
 * Pemutar tiruan: memutar satu adegan atau rangkaian adegan (video utuh)
 * sepanjang durasinya dengan visual, teks di layar, dan narasi sebagai teks —
 * gambaran kasar sebelum ada berkas videonya.
 */
export function SimulatedPlayer({
  segments,
  platform,
  label = "Simulasi",
}: {
  segments: PlayerSegment[];
  platform: Platform;
  /** Teks kecil di pojok kanan atas bingkai. */
  label?: string;
}) {
  const offsets: number[] = [];
  let duration = 0;
  for (const seg of segments) {
    offsets.push(duration);
    duration += seg.durationSeconds;
  }
  const sequence = segments.length > 1;

  const [time, setTimeState] = useState(0);
  const [playing, setPlaying] = useState(true);
  // Posisi terkini untuk loop animasi (state saja bisa tertinggal satu frame).
  const timeRef = useRef(0);

  function setTime(value: number) {
    timeRef.current = value;
    setTimeState(value);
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

  const ended = time >= duration;
  // Potongan yang sedang tampil (di ujung akhir: potongan terakhir).
  let index = 0;
  while (index < segments.length - 1 && time >= offsets[index + 1]) index++;
  const item = segments[index];
  const local = time - offsets[index];
  const ratio = item && item.durationSeconds > 0 ? Math.min(1, local / item.durationSeconds) : 0;
  // Narasi muncul sedikit setelah adegan mulai, seperti subtitle.
  const showNarration = item?.narration && ratio >= 0.08;

  function toggle() {
    if (ended) {
      setTime(0);
      setPlaying(true);
    } else {
      setPlaying((p) => !p);
    }
  }

  if (!item) return null;

  return (
    <div className="space-y-3">
      <div className="flex justify-center">
        <div
          role="img"
          aria-label={`Simulasi adegan ${item.number}: ${item.visualDescription || "tanpa deskripsi visual"}`}
          onClick={toggle}
          className={cn(
            "relative cursor-pointer overflow-hidden rounded-lg bg-neutral-900 text-white select-none",
            stageShape[platform],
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
          <p className="absolute inset-x-6 top-[22%] text-center text-xs leading-relaxed text-white/70 text-pretty sm:text-sm">
            {item.visualDescription || "Belum ada deskripsi visual"}
          </p>
          {item.onScreenText && (
            <p className="absolute inset-x-4 bottom-[30%] text-center font-heading text-lg font-semibold text-balance drop-shadow sm:text-2xl">
              {item.onScreenText}
            </p>
          )}
          {showNarration && (
            <p className="absolute inset-x-4 bottom-4 text-center text-sm text-pretty">
              <span className="rounded bg-black/60 box-decoration-clone px-1.5 py-0.5 leading-relaxed">
                {item.narration}
              </span>
            </p>
          )}
          {!playing && (
            <span
              aria-hidden
              className="absolute inset-0 grid place-items-center bg-black/30"
            >
              {ended ? <RotateCcwIcon className="size-10" /> : <PlayIcon className="size-10" />}
            </span>
          )}
        </div>
      </div>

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
            aria-valuetext={`${formatTimecode(time)} dari ${formatTimecode(duration)}${sequence ? `, adegan ${item.number}` : ""}`}
            className="h-1.5 w-full cursor-pointer accent-primary"
          />
          {sequence && (
            <span aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-1.5 h-1">
              {offsets.slice(1).map((offset) => (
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
      {sequence && (
        <ol aria-label="Lompat ke adegan" className="flex flex-wrap gap-1">
          {segments.map((seg, i) => (
            <li key={seg.sceneId}>
              <Button
                variant={i === index ? "secondary" : "ghost"}
                size="xs"
                aria-current={i === index || undefined}
                onClick={() => setTime(offsets[i])}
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
