"use client";

import { useState, type ReactNode } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SimulatedPlayer, type PlayerSegment } from "@/components/video/clip-preview";
import { formatDuration } from "@/lib/format";
import type { Platform } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Bingkai video utuh yang bisa diklik untuk memutar hasil gabungan dalam dialog.
 * Memakai berkas `previewUrl` bila ada, selain itu pemutar simulasi yang
 * memutar adegan berurutan.
 */
export function FinalVideoPlayer({
  title,
  version,
  previewUrl,
  segments,
  platform,
  className,
  children,
}: {
  title: string;
  version: number;
  previewUrl: string | null;
  segments: PlayerSegment[];
  platform: Platform;
  className?: string;
  /** Isi bingkai (thumbnail + ikon putar). */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const duration = segments.reduce((sum, s) => sum + s.durationSeconds, 0);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Putar video utuh versi ${version}`}
        className={cn(
          "outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          className,
        )}
      >
        {children}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              Video utuh versi {version} · {segments.length} adegan · {formatDuration(duration)}
              {!previewUrl && " · pemutar simulasi (video tiruan belum punya berkas)"}
            </DialogDescription>
          </DialogHeader>
          {open &&
            (previewUrl ? (
              <div className="flex justify-center">
                <video
                  src={previewUrl}
                  controls
                  autoPlay
                  playsInline
                  className={cn(
                    "rounded-lg bg-black",
                    platform === "youtube" ? "aspect-video w-full" : "aspect-[9/16] h-[min(58dvh,520px)]",
                  )}
                />
              </div>
            ) : (
              <SimulatedPlayer segments={segments} platform={platform} label={`Video v${version}`} />
            ))}
        </DialogContent>
      </Dialog>
    </>
  );
}
