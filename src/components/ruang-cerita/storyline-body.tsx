"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  CircleAlertIcon,
  Loader2Icon,
  PencilLineIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";

import {
  addBeatAction,
  deleteBeatAction,
  moveBeatAction,
} from "@/app/actions/storyline";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  BeatTextEditor,
  type BeatSaveStatus,
} from "@/components/ruang-cerita/beat-text-editor";
import { GenerateStorylineButton } from "@/components/ruang-cerita/generate-storyline-button";
import { DurationBar, StorylineActs } from "@/components/ruang-cerita/storyline-acts";
import { beatLabel } from "@/lib/format";
import type { BeatLabel, StoryBeat, Storyline } from "@/lib/types";

const ACT_TYPES: BeatLabel[] = ["hook", "konflik", "penutup"];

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

  // Salinan lokal urutan poin untuk perubahan optimistis; disinkronkan saat data server berubah.
  const [beats, setBeats] = useState(storyline.beats);
  const [serverBeats, setServerBeats] = useState(storyline.beats);
  if (storyline.beats !== serverBeats) {
    setServerBeats(storyline.beats);
    setBeats(storyline.beats);
  }
  const [focusBeatId, setFocusBeatId] = useState<string>();
  const [structurePending, startStructure] = useTransition();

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

  function move(beat: StoryBeat, direction: -1 | 1) {
    const before = beats;
    const next = [...beats];
    const i = next.findIndex((b) => b.id === beat.id);
    [next[i], next[i + direction]] = [next[i + direction], next[i]];
    setBeats(next.map((b, orderIndex) => ({ ...b, orderIndex })));
    startStructure(async () => {
      const { ok } = await moveBeatAction(beat.id, direction);
      if (!ok) {
        setBeats(before);
        toast.error("Gagal mengubah urutan");
      }
      router.refresh();
    });
  }

  function add(label: BeatLabel, index: number, restore?: StoryBeat) {
    startStructure(async () => {
      const result = await addBeatAction(storyline.id, {
        label,
        index,
        content: restore?.content || undefined,
        durationEstimate: restore?.durationEstimate,
      });
      if (!result.ok) {
        toast.error("Gagal menambah poin", { description: result.error });
        return;
      }
      if (!restore) setFocusBeatId(result.beat.id);
      const next = [...beats.filter((b) => b.id !== result.beat.id)];
      next.splice(result.beat.orderIndex, 0, result.beat);
      setBeats(next.map((b, orderIndex) => ({ ...b, orderIndex })));
      router.refresh();
    });
  }

  function remove(beat: StoryBeat) {
    if (beats.length <= 1) {
      toast.error("Storyline butuh minimal satu poin.");
      return;
    }
    const before = beats;
    setBeats(beats.filter((b) => b.id !== beat.id).map((b, orderIndex) => ({ ...b, orderIndex })));
    setStatuses((s) => {
      const next = { ...s };
      delete next[beat.id];
      return next;
    });
    startStructure(async () => {
      const result = await deleteBeatAction(beat.id);
      if (!result.ok) {
        setBeats(before);
        toast.error("Gagal menghapus", { description: result.error });
        return;
      }
      const removed = result.beat;
      toast("Poin dihapus", {
        description: removed.content ? `“${truncate(removed.content, 60)}”` : undefined,
        action: {
          label: "Urungkan",
          onClick: () => add(removed.label, removed.orderIndex, removed),
        },
      });
      router.refresh();
    });
  }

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
        beats={editing ? beats : storyline.beats}
        renderContent={
          editing
            ? (beat) => (
                <BeatTextEditor
                  beat={beat}
                  label={`Teks poin #${beat.orderIndex + 1} (${beatLabel[beat.label]})`}
                  onStatusChange={onStatusChange}
                  registerFlush={registerFlush}
                  autoFocus={beat.id === focusBeatId}
                />
              )
            : undefined
        }
        renderActions={
          editing
            ? (beat, { index, total }) => (
                <>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Naikkan poin #${index + 1}`}
                    disabled={structurePending || index === 0}
                    onClick={() => move(beat, -1)}
                  >
                    <ArrowUpIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Turunkan poin #${index + 1}`}
                    disabled={structurePending || index === total - 1}
                    onClick={() => move(beat, 1)}
                  >
                    <ArrowDownIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Hapus poin #${index + 1}`}
                    disabled={structurePending || total <= 1}
                    onClick={() => remove(beat)}
                    className="hover:text-destructive"
                  >
                    <Trash2Icon />
                  </Button>
                </>
              )
            : undefined
        }
        renderActFooter={
          editing
            ? (act) => (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={structurePending}
                  onClick={() => add(act.label, act.beats.at(-1)!.orderIndex + 1)}
                  className="text-muted-foreground"
                >
                  <PlusIcon />
                  Tambah poin {beatLabel[act.label].split(" /")[0].toLowerCase()}
                </Button>
              )
            : undefined
        }
      />

      {editing && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" disabled={structurePending} className="w-full border-dashed">
              <PlusIcon />
              Tambah babak di akhir
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center">
            {ACT_TYPES.map((label) => (
              <DropdownMenuItem key={label} onSelect={() => add(label, beats.length)}>
                {beatLabel[label]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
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

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
