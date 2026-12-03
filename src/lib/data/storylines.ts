import "server-only";

import { touchProject } from "@/lib/data/projects";
import { mockStorylines } from "@/lib/mock-data";
import type { BeatLabel, StoryBeat, Storyline } from "@/lib/types";

/**
 * Penyuntingan storyline (data tiruan).
 *
 * KONTRAK untuk backend: `updateBeatContent` = UPDATE story_beats SET content
 * pada baris itu + sentuh `projects.updated_at`. Mengubah versi yang sedang
 * aktif (tidak membuat versi baru).
 */
export async function updateBeatContent(
  beatId: string,
  content: string,
): Promise<StoryBeat | null> {
  for (const storyline of mockStorylines) {
    const beat = storyline.beats.find((b) => b.id === beatId);
    if (!beat) continue;
    beat.content = content.trim();
    touchProject(storyline.projectId);
    return beat;
  }
  return null;
}

function findStorylineOfBeat(beatId: string) {
  return mockStorylines.find((s) => s.beats.some((b) => b.id === beatId)) ?? null;
}

/** Urutkan menurut `orderIndex` lalu nomori ulang 0..n-1 tanpa celah. */
function renumber(beats: StoryBeat[]): void {
  beats.sort((a, b) => a.orderIndex - b.orderIndex);
  beats.forEach((b, i) => (b.orderIndex = i));
}

/** Hasil penyusun storyline yang siap disimpan sebagai versi baru. */
export interface StorylineDraft {
  title: string;
  summary: string;
  beats: Pick<StoryBeat, "label" | "content" | "durationEstimate">[];
}

/**
 * Simpan storyline hasil job sebagai versi berikutnya proyek itu.
 * KONTRAK: INSERT storylines (version = max + 1) + story_beats dalam satu transaksi.
 */
export function saveGeneratedStoryline(
  projectId: string,
  draft: StorylineDraft,
  createdAt: string,
): Storyline {
  const previous = mockStorylines
    .filter((s) => s.projectId === projectId)
    .reduce((max, s) => Math.max(max, s.version), 0);
  const id = `stl_${crypto.randomUUID().slice(0, 8)}`;
  const storyline: Storyline = {
    id,
    projectId,
    title: draft.title,
    summary: draft.summary,
    version: previous + 1,
    createdAt,
    beats: draft.beats.map((b, i) => ({ ...b, id: `${id}_b${i + 1}`, storylineId: id, orderIndex: i })),
  };
  mockStorylines.push(storyline);
  return storyline;
}

/** Perkiraan durasi poin baru (detik). */
export const DEFAULT_BEAT_SECONDS = 5;

export interface NewBeatInput {
  label: BeatLabel;
  /** Posisi tujuan (0 = paling awal). Di luar rentang = paling akhir. */
  index: number;
  content?: string;
  durationEstimate?: number;
}

/** Sisipkan poin baru di posisi `index`. KONTRAK: INSERT story_beats + geser order_index. */
export async function addBeat(
  storylineId: string,
  input: NewBeatInput,
): Promise<StoryBeat | null> {
  const storyline = mockStorylines.find((s) => s.id === storylineId);
  if (!storyline) return null;
  renumber(storyline.beats);

  const index = Math.max(0, Math.min(input.index, storyline.beats.length));
  for (const b of storyline.beats) if (b.orderIndex >= index) b.orderIndex += 1;

  const beat: StoryBeat = {
    id: `${storyline.id}_${crypto.randomUUID().slice(0, 6)}`,
    storylineId,
    orderIndex: index,
    label: input.label,
    content: input.content?.trim() ?? "",
    durationEstimate: input.durationEstimate ?? DEFAULT_BEAT_SECONDS,
  };
  storyline.beats.push(beat);
  renumber(storyline.beats);
  touchProject(storyline.projectId);
  return beat;
}

/** Hapus satu poin. Poin terakhir tidak boleh dihapus. */
export async function deleteBeat(
  beatId: string,
): Promise<{ ok: true; beat: StoryBeat } | { ok: false; reason: "not_found" | "last_beat" }> {
  const storyline = findStorylineOfBeat(beatId);
  if (!storyline) return { ok: false, reason: "not_found" };
  if (storyline.beats.length <= 1) return { ok: false, reason: "last_beat" };

  const beat = storyline.beats.find((b) => b.id === beatId)!;
  storyline.beats.splice(storyline.beats.indexOf(beat), 1);
  renumber(storyline.beats);
  touchProject(storyline.projectId);
  return { ok: true, beat };
}

/** Geser poin satu langkah ke atas (-1) atau ke bawah (+1). */
export async function moveBeat(beatId: string, direction: -1 | 1): Promise<boolean> {
  const storyline = findStorylineOfBeat(beatId);
  if (!storyline) return false;
  renumber(storyline.beats);

  const beat = storyline.beats.find((b) => b.id === beatId)!;
  const neighbor = storyline.beats.find((b) => b.orderIndex === beat.orderIndex + direction);
  if (!neighbor) return false;
  [beat.orderIndex, neighbor.orderIndex] = [neighbor.orderIndex, beat.orderIndex];
  renumber(storyline.beats);
  touchProject(storyline.projectId);
  return true;
}
