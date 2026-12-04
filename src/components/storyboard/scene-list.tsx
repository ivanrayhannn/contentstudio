"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckIcon,
  CircleAlertIcon,
  HardDriveIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  Loader2Icon,
  PlusIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import { toast } from "sonner";

import {
  addSceneAction,
  deleteSceneAction,
  moveSceneAction,
  updateSceneDurationAction,
} from "@/app/actions/storyboard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SceneCard } from "@/components/storyboard/scene-card";
import { SceneTimeline } from "@/components/storyboard/scene-timeline";
import { countSceneIssues, sceneNeedsAttention } from "@/lib/storyboard";
import type { Platform, Scene } from "@/lib/types";
import { cn } from "@/lib/utils";

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Jeda sebelum durasi disimpan, agar klik −/+ beruntun jadi satu simpan. */
const DURATION_SAVE_MS = 400;

/**
 * Garis waktu + daftar kartu adegan. Kartu bisa dibuka-tutup; mode
 * "Atur adegan" menampilkan tombol urutan dan pengatur durasi. Perubahan
 * langsung tampil (optimistis) dan tersimpan otomatis.
 */
export function SceneList({
  storyboardId,
  storageError: initialStorageError = null,
  scenes: serverScenes,
  platform,
  target,
  locked = false,
}: {
  storyboardId: string;
  /** Pesan bila penyimpanan lokal terakhir gagal (dari server). */
  storageError?: string | null;
  /** Adegan urut menurut `orderIndex`. */
  scenes: Scene[];
  platform: Platform;
  /** Durasi target proyek (detik). */
  target: number;
  /** Storyboard sedang dibuat ulang — penyuntingan dikunci. */
  locked?: boolean;
}) {
  const router = useRouter();
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set());
  const [editing, setEditing] = useState(false);
  const [onlyAttention, setOnlyAttention] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [movePending, startMove] = useTransition();
  const [structurePending, startStructure] = useTransition();
  const [confirmScene, setConfirmScene] = useState<Scene | null>(null);
  // Adegan yang perlu difokus setelah dirender (baru ditambah / dikembalikan).
  const focusSceneId = useRef<string | null>(null);
  const [saving, setSaving] = useState(0);
  const [storageError, setStorageError] = useState(initialStorageError);
  const [pendingDurations, setPendingDurations] = useState(0);

  // Salinan lokal untuk perubahan optimistis; disinkronkan saat data server berubah.
  const [scenes, setScenes] = useState(serverScenes);
  const [lastServer, setLastServer] = useState(serverScenes);
  if (serverScenes !== lastServer) {
    setLastServer(serverScenes);
    setScenes(serverScenes);
  }

  // Durasi yang menunggu disimpan, per adegan.
  const durationTimers = useRef(new Map<string, { timer: number; save: () => Promise<void> }>());
  useEffect(() => {
    const timers = durationTimers.current;
    return () => timers.forEach(({ timer }) => window.clearTimeout(timer));
  }, []);

  // Fokus ke adegan yang baru ditambah agar pengguna keyboard tidak tersesat.
  useEffect(() => {
    const id = focusSceneId.current;
    if (!id) return;
    const target = document.querySelector<HTMLButtonElement>(`#${id}-title button`);
    if (!target) return;
    focusSceneId.current = null;
    target.focus();
    target.scrollIntoView({ block: "nearest" });
  }, [scenes]);

  const issues = countSceneIssues(scenes);
  const attentionCount = scenes.filter(sceneNeedsAttention).length;
  // Saring hanya saat tidak mengatur urutan, dan hanya bila masih ada yang perlu perhatian.
  const filtering = onlyAttention && !editing && attentionCount > 0;

  const allOpen = scenes.length > 0 && scenes.every((s) => openIds.has(s.id));
  const editable = editing && !locked;

  let cursor = 0;
  const timed = scenes.map((scene) => {
    const start = cursor;
    cursor += scene.durationSeconds;
    return { scene, start };
  });

  function toggle(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /** Catat hasil simpan lokal dari aksi; beri tahu sekali saat mulai gagal. */
  function noteStorage(error: string | undefined) {
    setStorageError((prev) => {
      if (error && !prev) {
        toast.warning("Belum tersimpan ke komputer", {
          description: `${error} Perubahan tetap ada selama server berjalan dan disimpan lagi pada perubahan berikutnya.`,
        });
      }
      return error ?? null;
    });
  }

  function move(scene: Scene, direction: -1 | 1) {
    const before = scenes;
    const next = [...scenes];
    const i = next.findIndex((s) => s.id === scene.id);
    const j = i + direction;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setScenes(next.map((s, orderIndex) => ({ ...s, orderIndex })));
    setAnnouncement(`Adegan ${i + 1} dipindah ke posisi ${j + 1}.`);
    startMove(async () => {
      const result = await moveSceneAction(scene.id, direction);
      if (!result.ok) {
        setScenes(before);
        toast.error("Gagal mengubah urutan adegan");
        router.refresh();
        return;
      }
      noteStorage(result.storageError);
    });
  }

  function insert(index: number, restore?: Scene) {
    startStructure(async () => {
      const result = await addSceneAction(storyboardId, {
        index,
        visualDescription: restore?.visualDescription,
        narration: restore?.narration,
        onScreenText: restore?.onScreenText,
        durationSeconds: restore?.durationSeconds,
        status: restore?.status,
      });
      if (!result.ok) {
        toast.error("Gagal menambah adegan", { description: result.error });
        return;
      }
      noteStorage(result.storageError);
      const added = result.scene;
      setScenes((prev) => {
        const next = [...prev];
        next.splice(added.orderIndex, 0, added);
        return next.map((s, orderIndex) => ({ ...s, orderIndex }));
      });
      if (!restore) setOpenIds((prev) => new Set(prev).add(added.id));
      focusSceneId.current = added.id;
      setAnnouncement(
        restore
          ? `Adegan ${added.orderIndex + 1} dikembalikan.`
          : `Adegan baru ditambahkan di posisi ${added.orderIndex + 1}.`,
      );
    });
  }

  function remove(scene: Scene) {
    setConfirmScene(null);
    const before = scenes;
    const pending = durationTimers.current.get(scene.id);
    if (pending) {
      window.clearTimeout(pending.timer);
      durationTimers.current.delete(scene.id);
      setPendingDurations(durationTimers.current.size);
    }
    setScenes(
      scenes.filter((s) => s.id !== scene.id).map((s, orderIndex) => ({ ...s, orderIndex })),
    );
    startStructure(async () => {
      const result = await deleteSceneAction(scene.id);
      if (!result.ok) {
        setScenes(before);
        toast.error("Gagal menghapus adegan", { description: result.error });
        return;
      }
      noteStorage(result.storageError);
      const removed = { ...result.scene, durationSeconds: scene.durationSeconds };
      setAnnouncement(`Adegan ${scene.orderIndex + 1} dihapus.`);
      toast(`Adegan ${scene.orderIndex + 1} dihapus`, {
        description: removed.visualDescription
          ? `“${truncate(removed.visualDescription, 60)}”`
          : undefined,
        action: { label: "Urungkan", onClick: () => insert(removed.orderIndex, removed) },
      });
    });
  }

  async function saveDuration(sceneId: string, seconds: number) {
    setSaving((n) => n + 1);
    try {
      const result = await updateSceneDurationAction(sceneId, seconds);
      if (!result.ok) {
        toast.error("Durasi tidak tersimpan", { description: result.error });
        router.refresh();
      } else {
        noteStorage(result.storageError);
      }
    } finally {
      setSaving((n) => n - 1);
    }
  }

  function changeDuration(scene: Scene, seconds: number) {
    setScenes((prev) =>
      prev.map((s) => (s.id === scene.id ? { ...s, durationSeconds: seconds } : s)),
    );
    const timers = durationTimers.current;
    const pending = timers.get(scene.id);
    if (pending) window.clearTimeout(pending.timer);
    const save = () => {
      timers.delete(scene.id);
      setPendingDurations(timers.size);
      return saveDuration(scene.id, seconds);
    };
    timers.set(scene.id, { timer: window.setTimeout(save, DURATION_SAVE_MS), save });
    setPendingDurations(timers.size);
  }

  async function finishEditing() {
    // Simpan durasi yang masih menunggu sebelum menyegarkan halaman.
    const pending = [...durationTimers.current.values()];
    pending.forEach(({ timer }) => window.clearTimeout(timer));
    await Promise.all(pending.map(({ save }) => save()));
    setEditing(false);
    setAnnouncement("");
    router.refresh();
  }

  const busy = movePending || structurePending || saving > 0 || pendingDurations > 0;

  // Jangan biarkan tab ditutup saat perubahan belum terkirim ke server.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  return (
    <section aria-label="Adegan" className="space-y-4">
      <SceneTimeline scenes={scenes} target={target} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">
          Adegan <span className="text-muted-foreground tabular-nums">({scenes.length})</span>
          {(editing || storageError) && (
            <span
              className={cn(
                "ml-2 inline-flex items-center gap-1 text-xs font-normal",
                storageError && !busy ? "text-destructive" : "text-muted-foreground",
              )}
              aria-live="polite"
            >
              {busy ? (
                <>
                  <Loader2Icon className="size-3 animate-spin" />
                  Menyimpan…
                </>
              ) : storageError ? (
                <>
                  <CircleAlertIcon className="size-3" />
                  Belum tersimpan ke komputer
                </>
              ) : (
                <>
                  <HardDriveIcon className="size-3" />
                  Tersimpan di komputer ini
                </>
              )}
            </span>
          )}
        </h3>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setOpenIds(allOpen ? new Set() : new Set(scenes.map((s) => s.id)))}
          >
            {allOpen ? <ChevronsDownUpIcon /> : <ChevronsUpDownIcon />}
            {allOpen ? "Tutup semua" : "Buka semua"}
          </Button>
          {editing ? (
            <Button size="sm" onClick={finishEditing}>
              <CheckIcon />
              Selesai
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={locked}
              title={locked ? "Tunggu storyboard baru selesai dibuat" : undefined}
              onClick={() => setEditing(true)}
            >
              <SlidersHorizontalIcon />
              Atur adegan
            </Button>
          )}
        </div>
      </div>

      {attentionCount > 0 && (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2",
            issues.failed > 0 ? "border-destructive/30 bg-destructive/5" : "border-dashed",
          )}
        >
          <p className="flex items-center gap-1.5 text-xs">
            <CircleAlertIcon
              aria-hidden
              className={cn("size-3.5", issues.failed > 0 ? "text-destructive" : "text-muted-foreground")}
            />
            <span>
              {[
                issues.incomplete > 0 && `${issues.incomplete} adegan belum lengkap`,
                issues.failed > 0 && `${issues.failed} klip gagal`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </p>
          {!editing && (
            <div role="group" aria-label="Saring adegan" className="flex gap-1">
              <Button
                variant={filtering ? "ghost" : "outline"}
                size="xs"
                aria-pressed={!filtering}
                onClick={() => setOnlyAttention(false)}
              >
                Semua ({scenes.length})
              </Button>
              <Button
                variant={filtering ? "outline" : "ghost"}
                size="xs"
                aria-pressed={filtering}
                onClick={() => setOnlyAttention(true)}
              >
                Perlu perhatian ({attentionCount})
              </Button>
            </div>
          )}
        </div>
      )}

      {editing && (
        <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
          {locked
            ? "Storyboard sedang dibuat ulang — urutan & durasi dikunci sampai selesai."
            : "Mode atur — pindahkan adegan dengan panah dan ubah durasinya. Perubahan tersimpan otomatis."}
        </p>
      )}

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <ol className="space-y-2" aria-label="Daftar adegan">
        {timed.map(({ scene, start }) => (
          <li key={scene.id} hidden={filtering && !sceneNeedsAttention(scene)}>
            <SceneCard
              scene={scene}
              start={start}
              platform={platform}
              open={openIds.has(scene.id)}
              onToggle={() => toggle(scene.id)}
              edit={
                editing
                  ? {
                      total: scenes.length,
                      disabled: !editable || movePending || structurePending,
                      onMove: (direction) => move(scene, direction),
                      onDurationChange: (seconds) => changeDuration(scene, seconds),
                      onDelete: () => setConfirmScene(scene),
                    }
                  : undefined
              }
            />
            {editing && (
              <div className="flex justify-center py-0.5">
                <Button
                  variant="ghost"
                  size="xs"
                  disabled={!editable || structurePending}
                  onClick={() => insert(scene.orderIndex + 1)}
                  className="text-muted-foreground"
                  aria-label={`Sisipkan adegan baru setelah adegan ${scene.orderIndex + 1}`}
                >
                  <PlusIcon />
                  Sisipkan adegan
                </Button>
              </div>
            )}
          </li>
        ))}
      </ol>

      <Dialog open={!!confirmScene} onOpenChange={(open) => !open && setConfirmScene(null)}>
        <DialogContent className="sm:max-w-md">
          {confirmScene && (
            <>
              <DialogHeader>
                <DialogTitle>Hapus adegan {confirmScene.orderIndex + 1}?</DialogTitle>
                <DialogDescription>
                  Adegan sesudahnya akan maju satu posisi dan total durasi berkurang{" "}
                  {confirmScene.durationSeconds} dtk. Kamu masih bisa mengurungkannya sesaat
                  setelah dihapus.
                </DialogDescription>
              </DialogHeader>
              {confirmScene.visualDescription && (
                <blockquote className="rounded-lg bg-muted/60 p-3 text-sm text-pretty">
                  {truncate(confirmScene.visualDescription, 160)}
                </blockquote>
              )}
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Batal</Button>
                </DialogClose>
                <Button variant="destructive" onClick={() => remove(confirmScene)}>
                  Hapus adegan
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
