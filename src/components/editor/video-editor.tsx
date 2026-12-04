"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ClapperboardIcon, DownloadIcon, SaveIcon } from "lucide-react";

import { EditorInspector } from "@/components/editor/editor-inspector";
import {
  clipLength,
  EditorTimeline,
  type EditorSelection,
} from "@/components/editor/editor-timeline";
import { StubButton } from "@/components/ruang-cerita/stub-button";
import {
  PlayerControls,
  segmentAt,
  segmentOffsets,
  SequenceStage,
  useSequenceClock,
  type PlayerSegment,
} from "@/components/sequence-player";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { EditorBoard } from "@/lib/data/editor";
import { formatDateTime, formatDuration, platformLabel } from "@/lib/format";
import type { Project } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Fokus sedang di kolom isian/tombol? Spasi jangan dibajak. */
function typingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || !!target.closest("input, textarea, select, button, a, [role=slider]"))
  );
}

/**
 * Halaman Editor Video satu proyek (data tiruan): pratinjau hasil edit,
 * timeline klip/teks/narasi/musik yang mengikuti pemutar, dan panel detail.
 */
export function VideoEditor({ project, board }: { project: Project; board: EditorBoard }) {
  const { version, versions, music: library, video } = board;
  const state = version.editState;
  const music = library.find((m) => m.id === state.audio.musicId) ?? null;
  const [selection, setSelection] = useState<EditorSelection>(null);

  const segments: PlayerSegment[] = state.clips.map((clip) => ({
    sceneId: clip.id,
    number: clip.sceneNumber,
    durationSeconds: clipLength(clip),
    visualDescription: clip.visualDescription,
    narration: clip.narration,
    onScreenText: "",
  }));
  const { offsets, duration } = segmentOffsets(segments);
  const clock = useSequenceClock(duration, false);
  const current = segments[segmentAt(offsets, clock.time)];
  const latest = versions[0]?.versionNumber === version.versionNumber;

  // Spasi = putar/jeda. Ref supaya pendengar tidak dipasang ulang tiap frame.
  const toggleRef = useRef(clock.toggle);
  useEffect(() => {
    toggleRef.current = clock.toggle;
  });
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code !== "Space" || e.repeat || typingTarget(e.target)) return;
      if (document.querySelector("[role=dialog]")) return;
      e.preventDefault();
      toggleRef.current();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <article className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs text-muted-foreground">
            {version.note} · disimpan {formatDateTime(version.createdAt)}
          </p>
          <h2 className="font-heading text-2xl font-semibold tracking-tight text-balance">
            {project.title}
          </h2>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <Badge variant="secondary">{platformLabel[project.platform]}</Badge>
            <Badge variant="outline">{formatDuration(duration)}</Badge>
            {!latest && <Badge variant="outline">Versi lama</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/video?proyek=${project.id}`}>
              <ClapperboardIcon />
              Video
            </Link>
          </Button>
          <StubButton variant="outline" size="sm" message="Unduh video belum tersambung.">
            <DownloadIcon />
            Unduh
          </StubButton>
          <StubButton size="sm" message="Simpan sebagai versi baru belum tersambung.">
            <SaveIcon />
            Simpan versi
          </StubButton>
        </div>
      </header>

      {board.rendering && (
        <p
          role="status"
          className="rounded-lg border bg-muted/60 px-3 py-2 text-xs text-muted-foreground"
        >
          Versi {video.currentVersion + 1} sedang digabung di halaman Video. Editor tetap membuka
          versi {video.currentVersion}.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-label="Pratinjau" className="space-y-3 rounded-xl border p-3 sm:p-4">
          <div className="flex justify-center">
            <SequenceStage
              segments={segments}
              clock={clock}
              platform={project.platform}
              label={`Versi ${version.versionNumber}`}
              overlays={state.texts}
              className={cn(project.platform !== "youtube" && "h-[min(52dvh,440px)]")}
            />
          </div>
          <PlayerControls
            clock={clock}
            markers={offsets.slice(1)}
            currentLabel={current ? `adegan ${current.number}` : undefined}
          />
        </section>

        <aside aria-label="Detail" className="rounded-xl border p-4">
          <EditorInspector
            projectId={project.id}
            state={state}
            music={music}
            selection={selection}
            onClose={() => setSelection(null)}
            versions={versions}
            openVersion={version.versionNumber}
          />
        </aside>
      </div>

      <EditorTimeline
        state={state}
        music={music}
        clock={clock}
        selection={selection}
        onSelect={setSelection}
      />
    </article>
  );
}
