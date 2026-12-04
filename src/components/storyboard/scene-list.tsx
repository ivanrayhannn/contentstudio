"use client";

import { useState } from "react";
import { ChevronsDownUpIcon, ChevronsUpDownIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SceneCard } from "@/components/storyboard/scene-card";
import type { Platform, Scene } from "@/lib/types";

/**
 * Daftar kartu adegan dengan detail buka-tutup. Semua tertutup di awal agar
 * seluruh alur terlihat sekilas; buka satu per satu atau sekaligus.
 */
export function SceneList({
  scenes,
  platform,
}: {
  /** Adegan urut, masing-masing dengan detik mulainya. */
  scenes: { scene: Scene; start: number }[];
  platform: Platform;
}) {
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set());
  const allOpen = scenes.length > 0 && scenes.every(({ scene }) => openIds.has(scene.id));

  function toggle(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section aria-label="Adegan" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">
          Adegan <span className="text-muted-foreground tabular-nums">({scenes.length})</span>
        </h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            setOpenIds(allOpen ? new Set() : new Set(scenes.map(({ scene }) => scene.id)))
          }
        >
          {allOpen ? <ChevronsDownUpIcon /> : <ChevronsUpDownIcon />}
          {allOpen ? "Tutup semua" : "Buka semua"}
        </Button>
      </div>

      <ol className="space-y-2" aria-label="Daftar adegan">
        {scenes.map(({ scene, start }) => (
          <li key={scene.id}>
            <SceneCard
              scene={scene}
              start={start}
              platform={platform}
              open={openIds.has(scene.id)}
              onToggle={() => toggle(scene.id)}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}
