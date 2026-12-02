"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  CheckIcon,
  CircleAlertIcon,
  Loader2Icon,
  PencilLineIcon,
  RefreshCwIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  BeatTextEditor,
  type BeatSaveStatus,
} from "@/components/ruang-cerita/beat-text-editor";
import { GenerateStorylineButton } from "@/components/ruang-cerita/generate-storyline-button";
import { DurationBar, StorylineActs } from "@/components/ruang-cerita/storyline-acts";
import { beatLabel } from "@/lib/format";
import type { Storyline } from "@/lib/types";

/**
 * Isi storyline + mode sunting. `heading` dan `notices` dirender di server
 * (judul/versi dan banner job) lalu diletakkan di sini.
 */
export function StorylineBody({
  projectId,
  storyline,
  targetDuration,
  busy,
  heading,
  notices,
}: {
  projectId: string;
  storyline: Storyline;
  targetDuration: number;
  /** Ada job storyline yang sedang berjalan. */
  busy: boolean;
  heading: ReactNode;
  notices?: ReactNode;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [statuses, setStatuses] = useState<Record<string, BeatSaveStatus>>({});
  const flushers = useRef(new Map<string, () => Promise<boolean>>());

  const onStatusChange = useCallback((beatId: string, status: BeatSaveStatus) => {
    setStatuses((s) => (s[beatId] === status ? s : { ...s, [beatId]: status }));
  }, []);

  const registerFlush = useCallback(
    (beatId: string, flush: (() => Promise<boolean>) | null) => {
      if (flush) flushers.current.set(beatId, flush);
      else flushers.current.delete(beatId);
    },
    [],
  );

  const overall = useMemo(() => {
    const values = Object.values(statuses);
    if (values.includes("error")) return "error";
    if (values.includes("saving")) return "saving";
    if (values.includes("dirty")) return "dirty";
    if (values.includes("saved")) return "saved";
    return "idle";
  }, [statuses]);

  // Peringatkan bila tab ditutup saat masih ada teks yang belum tersimpan.
  const unsaved = editing && overall !== "idle" && overall !== "saved";
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  async function finish() {
    setFinishing(true);
    const results = await Promise.all([...flushers.current.values()].map((f) => f()));
    setFinishing(false);
    if (results.every(Boolean)) {
      setEditing(false);
      setStatuses({});
      router.refresh();
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        {heading}
        <div className="flex items-center gap-2">
          {editing && <SaveIndicator status={overall} />}
          {editing ? (
            <Button size="sm" onClick={finish} disabled={finishing}>
              {finishing ? <Loader2Icon className="animate-spin" /> : <CheckIcon />}
              Selesai
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled={busy} onClick={() => setEditing(true)}>
              <PencilLineIcon />
              Edit
            </Button>
          )}
          {!editing && (
            <GenerateStorylineButton
              projectId={projectId}
              variant="outline"
              size="sm"
              disabled={busy}
              icon={<RefreshCwIcon />}
            >
              Buat Ulang
            </GenerateStorylineButton>
          )}
        </div>
      </div>

      {notices}

      {editing && (
        <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
          Mode sunting — perubahan tersimpan otomatis di komputer ini. Tekan{" "}
          <span className="font-medium text-foreground">Selesai</span> bila sudah.
        </p>
      )}

      <p className="text-sm leading-relaxed text-pretty">{storyline.summary}</p>
      <DurationBar storyline={storyline} target={targetDuration} />

      <StorylineActs
        beats={storyline.beats}
        renderContent={
          editing
            ? (beat) => (
                <BeatTextEditor
                  beat={beat}
                  label={`Teks poin #${beat.orderIndex + 1} (${beatLabel[beat.label]})`}
                  onStatusChange={onStatusChange}
                  registerFlush={registerFlush}
                />
              )
            : undefined
        }
      />
    </>
  );
}

function SaveIndicator({ status }: { status: BeatSaveStatus }) {
  const content = {
    idle: null,
    dirty: <span>Belum tersimpan…</span>,
    saving: (
      <>
        <Loader2Icon className="size-3 animate-spin" /> Menyimpan…
      </>
    ),
    saved: (
      <>
        <CheckIcon className="size-3" /> Tersimpan
      </>
    ),
    error: (
      <span className="flex items-center gap-1 text-destructive">
        <CircleAlertIcon className="size-3" /> Ada yang belum tersimpan
      </span>
    ),
  }[status];

  return (
    <span className="flex items-center gap-1 text-xs text-muted-foreground" aria-live="polite">
      {content}
    </span>
  );
}
