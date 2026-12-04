import Link from "next/link";
import { XIcon } from "lucide-react";

import { clipLength, type EditorSelection } from "@/components/editor/editor-timeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatDuration, formatTimecode } from "@/lib/format";
import type { EditState, MusicTrack, TextPosition, VideoVersion } from "@/lib/types";
import { cn } from "@/lib/utils";

const positionLabel: Record<TextPosition, string> = {
  top: "Atas",
  center: "Tengah",
  bottom: "Bawah",
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right tabular-nums">{children}</dd>
    </div>
  );
}

function PanelHeader({ title, onClose }: { title: string; onClose?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-medium">{title}</h3>
      {onClose && (
        <Button variant="ghost" size="icon-xs" onClick={onClose} aria-label="Tutup detail">
          <XIcon />
        </Button>
      )}
    </div>
  );
}

/**
 * Panel kanan editor: detail klip/teks yang dipilih di timeline, atau
 * ringkasan video + riwayat versi bila tidak ada yang dipilih.
 */
export function EditorInspector({
  projectId,
  state,
  music,
  selection,
  onClose,
  versions,
  openVersion,
}: {
  projectId: string;
  state: EditState;
  music: MusicTrack | null;
  selection: EditorSelection;
  onClose: () => void;
  versions: VideoVersion[];
  openVersion: number;
}) {
  if (selection?.kind === "clip") {
    const index = state.clips.findIndex((c) => c.id === selection.id);
    const clip = state.clips[index];
    if (clip) {
      const start = state.clips.slice(0, index).reduce((sum, c) => sum + clipLength(c), 0);
      const trimmed = clip.trimStart > 0 || clip.trimEnd < clip.sourceDuration;
      return (
        <div className="space-y-3">
          <PanelHeader title={`Klip adegan ${clip.sceneNumber}`} onClose={onClose} />
          <p className="text-sm text-muted-foreground text-pretty">
            {clip.visualDescription || <span className="italic">Belum ada deskripsi visual</span>}
          </p>
          <dl className="space-y-1.5">
            <Row label="Urutan">
              {index + 1} dari {state.clips.length}
            </Row>
            <Row label="Di video">
              {formatTimecode(start)}–{formatTimecode(start + clipLength(clip))}
            </Row>
            <Row label="Durasi">{formatDuration(clipLength(clip))}</Row>
            <Row label="Dari klip asli">
              {formatTimecode(clip.trimStart)}–{formatTimecode(clip.trimEnd)} dari{" "}
              {formatDuration(clip.sourceDuration)}
              {trimmed && (
                <Badge variant="secondary" className="ml-1.5">
                  dipotong
                </Badge>
              )}
            </Row>
          </dl>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Narasi</p>
            <p className="text-sm text-pretty">
              {clip.narration || <span className="text-muted-foreground italic">Tanpa narasi</span>}
            </p>
          </div>
        </div>
      );
    }
  }

  if (selection?.kind === "text") {
    const text = state.texts.find((t) => t.id === selection.id);
    if (text) {
      return (
        <div className="space-y-3">
          <PanelHeader title="Teks di layar" onClose={onClose} />
          <p className="rounded-md bg-muted px-3 py-2 font-heading text-base font-semibold text-balance">
            {text.text}
          </p>
          <dl className="space-y-1.5">
            <Row label="Tampil">
              {formatTimecode(text.start)}–{formatTimecode(text.start + text.duration)}
            </Row>
            <Row label="Durasi">{formatDuration(text.duration)}</Row>
            <Row label="Posisi">{positionLabel[text.position]}</Row>
          </dl>
        </div>
      );
    }
  }

  const duration = state.clips.reduce((sum, c) => sum + clipLength(c), 0);
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <PanelHeader title="Ringkasan" />
        <dl className="space-y-1.5">
          <Row label="Durasi">{formatDuration(duration)}</Row>
          <Row label="Klip">{state.clips.length}</Row>
          <Row label="Teks di layar">{state.texts.length}</Row>
          <Row label="Narasi">volume {state.audio.narrationVolume}%</Row>
          <Row label="Musik">
            {music ? `${music.title} · ${state.audio.musicVolume}%` : "Tanpa musik"}
          </Row>
        </dl>
        <p className="text-xs text-muted-foreground text-pretty">
          Pilih klip atau teks di timeline untuk melihat detailnya. Spasi untuk putar/jeda.
        </p>
      </div>

      <div className="space-y-2">
        <h3 className="font-medium">Riwayat versi</h3>
        <ol className="space-y-1">
          {versions.map((v) => {
            const open = v.versionNumber === openVersion;
            return (
              <li key={v.id}>
                <Link
                  href={`/editor?proyek=${projectId}&versi=${v.versionNumber}`}
                  aria-current={open ? "page" : undefined}
                  className={cn(
                    "block rounded-md border px-3 py-2 text-sm transition-colors hover:bg-accent",
                    open && "border-primary/40 bg-accent",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{v.note}</span>
                    {open && <Badge variant="secondary">Dibuka</Badge>}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(v.createdAt)} ·{" "}
                    {formatDuration(v.editState.clips.reduce((sum, c) => sum + clipLength(c), 0))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
