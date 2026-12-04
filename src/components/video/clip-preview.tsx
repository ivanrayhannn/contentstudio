"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { SimulatedPlayer, stageShape } from "@/components/sequence-player";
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
