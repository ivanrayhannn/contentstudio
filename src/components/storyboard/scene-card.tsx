"use client";

import { useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  CircleDashedIcon,
  CircleCheckIcon,
  ClockIcon,
  ImageIcon,
  MinusIcon,
  PlusIcon,
  Trash2Icon,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDuration, formatTimecode, sceneStatusLabel } from "@/lib/format";
import type { Platform, Scene, SceneStatus } from "@/lib/types";
import { isSceneFailed, isSceneIncomplete } from "@/lib/storyboard";
import { cn } from "@/lib/utils";
import {
  SCENE_DURATION_MAX,
  SCENE_DURATION_MIN,
  SCENE_SECONDS_SUGGESTED_MAX,
  SCENE_SECONDS_SUGGESTED_MIN,
} from "@/lib/validation/storyboard";

const statusIcon: Record<SceneStatus, LucideIcon> = {
  pending: ImageIcon,
  queued: ClockIcon,
  rendered: CircleCheckIcon,
  failed: CircleAlertIcon,
};

/**
 * Rasio bingkai mengikuti platform: YouTube mendatar, TikTok/Reels tegak.
 * Bingkai mengecil saat kartu tertutup agar papan mudah dipindai.
 */
const frameShape: Record<Platform, { open: string; closed: string }> = {
  youtube: { open: "aspect-video w-24 sm:w-40", closed: "aspect-video w-20 sm:w-24" },
  tiktok: { open: "aspect-[9/16] w-16 sm:w-24", closed: "aspect-[9/16] w-10 sm:w-12" },
  reels: { open: "aspect-[9/16] w-16 sm:w-24", closed: "aspect-[9/16] w-10 sm:w-12" },
};

export function SceneStatusBadge({ status }: { status: SceneStatus }) {
  const Icon = statusIcon[status];
  return (
    <Badge
      variant={status === "failed" ? "destructive" : status === "pending" ? "outline" : "secondary"}
      className="gap-1"
    >
      <Icon className="size-3" />
      {sceneStatusLabel[status]}
    </Badge>
  );
}

/** Bingkai pratinjau adegan; gambar/klip baru ada di fase video. */
function SceneFrame({ scene, platform, open }: { scene: Scene; platform: Platform; open: boolean }) {
  const Icon = statusIcon[scene.status];
  return (
    <div
      aria-hidden
      className={cn(
        "relative grid shrink-0 place-items-center self-start overflow-hidden rounded-lg border bg-muted text-muted-foreground transition-[width] duration-200 motion-reduce:transition-none",
        open ? frameShape[platform].open : frameShape[platform].closed,
        scene.status === "rendered" && "border-primary/40 bg-primary/10 text-primary",
        scene.status === "failed" && "border-destructive/40 bg-destructive/10 text-destructive",
        isSceneIncomplete(scene) && "border-dashed border-muted-foreground/60",
      )}
    >
      {open && <Icon className="absolute top-1.5 right-1.5 size-3.5" />}
      <span
        className={cn("font-heading font-semibold tabular-nums", open ? "text-2xl" : "text-base")}
      >
        {scene.orderIndex + 1}
      </span>
      {open && scene.onScreenText && (
        <span className="absolute inset-x-1 bottom-1 truncate rounded bg-background/80 px-1 text-center text-[9px] leading-4 text-foreground">
          {scene.onScreenText}
        </span>
      )}
    </div>
  );
}

function EmptyVisual() {
  return <span className="text-muted-foreground italic">Belum ada deskripsi visual</span>;
}

/** Pengatur durasi adegan: −/+ per detik atau ketik angkanya. */
function DurationStepper({
  sceneNumber,
  value,
  disabled,
  onChange,
}: {
  sceneNumber: number;
  value: number;
  disabled?: boolean;
  onChange: (seconds: number) => void;
}) {
  // Teks yang sedang diketik; `null` = tampilkan nilai tersimpan.
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    const n = Number(draft);
    setDraft(null);
    if (!Number.isInteger(n)) return;
    const clamped = Math.min(SCENE_DURATION_MAX, Math.max(SCENE_DURATION_MIN, n));
    if (clamped !== value) onChange(clamped);
  }

  return (
    <div
      role="group"
      aria-label={`Durasi adegan ${sceneNumber}`}
      className="flex items-center gap-1"
    >
      <Button
        variant="outline"
        size="icon-xs"
        aria-label={`Kurangi durasi adegan ${sceneNumber}`}
        disabled={disabled || value <= SCENE_DURATION_MIN}
        onClick={() => onChange(value - 1)}
      >
        <MinusIcon />
      </Button>
      <Input
        type="number"
        inputMode="numeric"
        min={SCENE_DURATION_MIN}
        max={SCENE_DURATION_MAX}
        aria-label={`Durasi adegan ${sceneNumber} (detik)`}
        disabled={disabled}
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setDraft(null);
        }}
        className="h-6 w-12 px-1 text-center text-xs tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <Button
        variant="outline"
        size="icon-xs"
        aria-label={`Tambah durasi adegan ${sceneNumber}`}
        disabled={disabled || value >= SCENE_DURATION_MAX}
        onClick={() => onChange(value + 1)}
      >
        <PlusIcon />
      </Button>
      <span className="text-xs text-muted-foreground">dtk</span>
    </div>
  );
}

/** Kontrol mode atur: urutan + durasi. */
export interface SceneEditControls {
  total: number;
  disabled: boolean;
  onMove: (direction: -1 | 1) => void;
  onDurationChange: (seconds: number) => void;
  /** Minta hapus (konfirmasi ditangani pemanggil). */
  onDelete: () => void;
}

/**
 * Satu adegan di papan. Tertutup: nomor, waktu, status, dan visual dua baris.
 * Terbuka: visual lengkap, narasi, teks di layar, dan catatan durasi.
 */
export function SceneCard({
  scene,
  start,
  platform,
  open,
  onToggle,
  edit,
}: {
  scene: Scene;
  /** Detik mulai, dari durasi adegan-adegan sebelumnya. */
  start: number;
  platform: Platform;
  open: boolean;
  onToggle: () => void;
  /** Diisi saat mode "Atur adegan": tampilkan tombol urutan & pengatur durasi. */
  edit?: SceneEditControls;
}) {
  const end = start + scene.durationSeconds;
  const number = scene.orderIndex + 1;
  const outOfRange =
    scene.durationSeconds < SCENE_SECONDS_SUGGESTED_MIN ||
    scene.durationSeconds > SCENE_SECONDS_SUGGESTED_MAX;
  const detailId = `${scene.id}-detail`;
  const issueId = `${scene.id}-issue`;
  const incomplete = isSceneIncomplete(scene);
  const failed = isSceneFailed(scene);

  return (
    <article
      aria-labelledby={`${scene.id}-title`}
      aria-describedby={incomplete || failed ? issueId : undefined}
      data-issue={failed ? "failed" : incomplete ? "incomplete" : undefined}
      className={cn(
        "flex gap-3 rounded-xl border bg-card p-3 transition-colors sm:gap-4",
        open ? "sm:p-4" : "hover:bg-muted/40",
        incomplete && "border-dashed border-muted-foreground/50",
        failed && "border-destructive/40",
      )}
    >
      <SceneFrame scene={scene} platform={platform} open={open} />

      <div className="min-w-0 flex-1 space-y-2">
        <header className="flex items-start justify-between gap-2">
          <h4 id={`${scene.id}-title`} className="min-w-0 text-sm font-medium">
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              aria-controls={detailId}
              className="group/toggle -m-1 flex items-center gap-1.5 rounded-md p-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ChevronDownIcon
                aria-hidden
                className={cn(
                  "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
                  !open && "-rotate-90",
                )}
              />
              <span>
                Adegan {number}
                <span className="ml-2 font-normal whitespace-nowrap text-muted-foreground tabular-nums">
                  {formatTimecode(start)}–{formatTimecode(end)}
                  {!edit && ` · ${formatDuration(scene.durationSeconds)}`}
                </span>
              </span>
            </button>
          </h4>
          <div className="flex flex-wrap justify-end gap-1">
            {incomplete && (
              <Badge variant="outline" className="gap-1 border-dashed border-muted-foreground/60">
                <CircleDashedIcon className="size-3" />
                Belum lengkap
              </Badge>
            )}
            <SceneStatusBadge status={scene.status} />
          </div>
        </header>

        {(incomplete || failed) && (
          <ul
            id={issueId}
            className={cn("space-y-0.5 text-xs", failed ? "text-destructive" : "text-muted-foreground")}
          >
            {incomplete && (
              <li className="flex gap-1.5 text-muted-foreground">
                <CircleDashedIcon aria-hidden className="mt-0.5 size-3 shrink-0" />
                Deskripsi visual masih kosong — klip adegan ini belum bisa dibuat.
              </li>
            )}
            {failed && (
              <li className="flex gap-1.5">
                <CircleAlertIcon aria-hidden className="mt-0.5 size-3 shrink-0" />
                Klip adegan ini gagal dibuat. Periksa deskripsi visualnya, lalu buat ulang klip di
                tahap Video.
              </li>
            )}
          </ul>
        )}

        {edit && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <DurationStepper
              sceneNumber={number}
              value={scene.durationSeconds}
              disabled={edit.disabled}
              onChange={edit.onDurationChange}
            />
            {outOfRange && (
              <span className="text-xs text-muted-foreground">
                Saran {SCENE_SECONDS_SUGGESTED_MIN}–{SCENE_SECONDS_SUGGESTED_MAX} dtk
              </span>
            )}
          </div>
        )}

        {!open && (
          <p className="line-clamp-2 text-sm text-muted-foreground text-pretty">
            {scene.visualDescription || <EmptyVisual />}
          </p>
        )}

        <div id={detailId} hidden={!open}>
          {open && (
            <div className="space-y-3 pt-1">
              <dl className="space-y-2.5 text-sm">
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Visual</dt>
                  <dd className="text-pretty">{scene.visualDescription || <EmptyVisual />}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Narasi</dt>
                  <dd className={cn("text-pretty", scene.narration ? "italic" : "text-muted-foreground")}>
                    {scene.narration || "Tanpa narasi"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Teks di layar</dt>
                  <dd className={cn(!scene.onScreenText && "text-muted-foreground")}>
                    {scene.onScreenText || "Tidak ada"}
                  </dd>
                </div>
              </dl>

              {outOfRange && !edit && (
                <p className="text-xs text-muted-foreground">
                  Di luar rentang {SCENE_SECONDS_SUGGESTED_MIN}–{SCENE_SECONDS_SUGGESTED_MAX} dtk
                  yang disarankan per adegan.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {edit && (
        <div className="-my-1 flex shrink-0 flex-col gap-1 self-start">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Naikkan adegan ${number}`}
            disabled={edit.disabled || scene.orderIndex === 0}
            onClick={() => edit.onMove(-1)}
          >
            <ArrowUpIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Turunkan adegan ${number}`}
            disabled={edit.disabled || scene.orderIndex === edit.total - 1}
            onClick={() => edit.onMove(1)}
          >
            <ArrowDownIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Hapus adegan ${number}`}
            disabled={edit.disabled || edit.total <= 1}
            title={edit.total <= 1 ? "Storyboard butuh minimal satu adegan" : undefined}
            onClick={edit.onDelete}
            className="hover:text-destructive"
          >
            <Trash2Icon />
          </Button>
        </div>
      )}
    </article>
  );
}
