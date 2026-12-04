import "server-only";

import { and, asc, desc, eq, gt, gte, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { storyBeats, storylines } from "@/db/schema";
import { touchProject } from "@/lib/data/projects";
import type { BeatLabel, StoryBeat, Storyline } from "@/lib/types";

/**
 * Storyline & babak (tabel `storylines`, `story_beats`).
 *
 * Invarian: `order_index` babak dalam satu storyline selalu rapat 0..n-1.
 * Semua perubahan susunan berjalan dalam satu transaksi dan menyentuh
 * `projects.updated_at`. Menyunting mengubah versi yang sedang aktif
 * (tidak membuat versi baru) — versi baru hanya dari "Buat Ulang".
 */

/** Perkiraan durasi poin baru (detik). */
export const DEFAULT_BEAT_SECONDS = 5;

function newBeatId(): string {
  return `beat_${crypto.randomUUID().slice(0, 8)}`;
}

function beatsOf(storylineId: string): StoryBeat[] {
  return getDb()
    .select()
    .from(storyBeats)
    .where(eq(storyBeats.storylineId, storylineId))
    .orderBy(asc(storyBeats.orderIndex))
    .all();
}

function withBeats(row: typeof storylines.$inferSelect | undefined): Storyline | null {
  return row ? { ...row, beats: beatsOf(row.id) } : null;
}

/** Satu storyline beserta babaknya (urut). */
export function getStoryline(storylineId: string): Storyline | null {
  return withBeats(getDb().select().from(storylines).where(eq(storylines.id, storylineId)).get());
}

/** Versi storyline tertinggi milik proyek, atau `null`. */
export function getLatestStoryline(projectId: string): Storyline | null {
  return withBeats(
    getDb()
      .select()
      .from(storylines)
      .where(eq(storylines.projectId, projectId))
      .orderBy(desc(storylines.version))
      .limit(1)
      .get(),
  );
}

/** Jumlah babak di versi terbaru tiap proyek (satu kueri, untuk daftar proyek). */
export function latestBeatCounts(): Map<string, number> {
  const rows = getDb().all<{ projectId: string; beats: number }>(sql`
    SELECT s.project_id AS projectId, COUNT(b.id) AS beats
    FROM storylines s
    LEFT JOIN story_beats b ON b.storyline_id = s.id
    WHERE s.version = (SELECT MAX(version) FROM storylines WHERE project_id = s.project_id)
    GROUP BY s.project_id
  `);
  return new Map(rows.map((r) => [r.projectId, r.beats]));
}

/** Id storyline versi terbaru tiap proyek (satu kueri). */
export function latestStorylineIds(): Map<string, string> {
  const rows = getDb().all<{ projectId: string; id: string }>(sql`
    SELECT s.project_id AS projectId, s.id AS id
    FROM storylines s
    WHERE s.version = (SELECT MAX(version) FROM storylines WHERE project_id = s.project_id)
  `);
  return new Map(rows.map((r) => [r.projectId, r.id]));
}

function findBeat(beatId: string) {
  return getDb()
    .select({ beat: storyBeats, projectId: storylines.projectId })
    .from(storyBeats)
    .innerJoin(storylines, eq(storylines.id, storyBeats.storylineId))
    .where(eq(storyBeats.id, beatId))
    .get();
}

/** Hasil penyusun storyline yang siap disimpan sebagai versi baru. */
export interface StorylineDraft {
  title: string;
  summary: string;
  beats: Pick<StoryBeat, "label" | "content" | "durationEstimate">[];
}

/** Simpan storyline hasil job sebagai versi berikutnya proyek itu (satu transaksi). */
export function saveGeneratedStoryline(
  projectId: string,
  draft: StorylineDraft,
  createdAt: string,
): Storyline {
  const id = `stl_${crypto.randomUUID().slice(0, 8)}`;
  getDb().transaction((tx) => {
    const { max } = tx
      .select({ max: sql<number>`COALESCE(MAX(${storylines.version}), 0)` })
      .from(storylines)
      .where(eq(storylines.projectId, projectId))
      .get()!;
    tx.insert(storylines)
      .values({ id, projectId, title: draft.title, summary: draft.summary, version: max + 1, createdAt })
      .run();
    tx.insert(storyBeats)
      .values(draft.beats.map((b, i) => ({ ...b, id: newBeatId(), storylineId: id, orderIndex: i })))
      .run();
  });
  return getStoryline(id)!;
}

export type BeatPatch = Partial<Pick<StoryBeat, "content" | "label" | "durationEstimate">>;

/** Ubah isi/jenis/durasi satu babak. Nilai harus sudah divalidasi pemanggil. */
export async function updateBeat(beatId: string, patch: BeatPatch): Promise<StoryBeat | null> {
  const found = findBeat(beatId);
  if (!found) return null;
  const values: BeatPatch = {};
  if (patch.content !== undefined) values.content = patch.content.trim();
  if (patch.label !== undefined) values.label = patch.label;
  if (patch.durationEstimate !== undefined) values.durationEstimate = patch.durationEstimate;
  if (Object.keys(values).length === 0) return found.beat;

  const beat = getDb()
    .update(storyBeats)
    .set(values)
    .where(eq(storyBeats.id, beatId))
    .returning()
    .get();
  touchProject(found.projectId);
  return beat ?? null;
}

/** Simpan teks satu babak (editor, simpan otomatis). */
export function updateBeatContent(beatId: string, content: string): Promise<StoryBeat | null> {
  return updateBeat(beatId, { content });
}

export interface NewBeatInput {
  label: BeatLabel;
  /** Posisi tujuan (0 = paling awal). Di luar rentang = paling akhir. */
  index: number;
  content?: string;
  durationEstimate?: number;
}

/** Sisipkan poin baru di posisi `index`; poin sesudahnya bergeser satu. */
export async function addBeat(storylineId: string, input: NewBeatInput): Promise<StoryBeat | null> {
  const storyline = getDb().select().from(storylines).where(eq(storylines.id, storylineId)).get();
  if (!storyline) return null;

  const id = newBeatId();
  getDb().transaction((tx) => {
    const { count } = tx
      .select({ count: sql<number>`COUNT(*)` })
      .from(storyBeats)
      .where(eq(storyBeats.storylineId, storylineId))
      .get()!;
    const index = Math.max(0, Math.min(Math.trunc(input.index), count));
    tx.update(storyBeats)
      .set({ orderIndex: sql`${storyBeats.orderIndex} + 1` })
      .where(and(eq(storyBeats.storylineId, storylineId), gte(storyBeats.orderIndex, index)))
      .run();
    tx.insert(storyBeats)
      .values({
        id,
        storylineId,
        orderIndex: index,
        label: input.label,
        content: input.content?.trim() ?? "",
        durationEstimate: input.durationEstimate ?? DEFAULT_BEAT_SECONDS,
      })
      .run();
  });
  touchProject(storyline.projectId);
  return getDb().select().from(storyBeats).where(eq(storyBeats.id, id)).get() ?? null;
}

/** Hapus satu poin; poin sesudahnya naik satu. Poin terakhir tidak boleh dihapus. */
export async function deleteBeat(
  beatId: string,
): Promise<{ ok: true; beat: StoryBeat } | { ok: false; reason: "not_found" | "last_beat" }> {
  const found = findBeat(beatId);
  if (!found) return { ok: false, reason: "not_found" };
  const { beat } = found;

  const deleted = getDb().transaction((tx) => {
    const { count } = tx
      .select({ count: sql<number>`COUNT(*)` })
      .from(storyBeats)
      .where(eq(storyBeats.storylineId, beat.storylineId))
      .get()!;
    if (count <= 1) return false;
    tx.delete(storyBeats).where(eq(storyBeats.id, beatId)).run();
    tx.update(storyBeats)
      .set({ orderIndex: sql`${storyBeats.orderIndex} - 1` })
      .where(and(eq(storyBeats.storylineId, beat.storylineId), gt(storyBeats.orderIndex, beat.orderIndex)))
      .run();
    return true;
  });
  if (!deleted) return { ok: false, reason: "last_beat" };
  touchProject(found.projectId);
  return { ok: true, beat };
}

/** Geser poin satu langkah ke atas (-1) atau ke bawah (+1). `false` bila sudah di ujung. */
export async function moveBeat(beatId: string, direction: -1 | 1): Promise<boolean> {
  const found = findBeat(beatId);
  if (!found) return false;
  const { beat } = found;

  const moved = getDb().transaction((tx) => {
    const neighbor = tx
      .select()
      .from(storyBeats)
      .where(
        and(
          eq(storyBeats.storylineId, beat.storylineId),
          eq(storyBeats.orderIndex, beat.orderIndex + direction),
        ),
      )
      .get();
    if (!neighbor) return false;
    tx.update(storyBeats).set({ orderIndex: neighbor.orderIndex }).where(eq(storyBeats.id, beat.id)).run();
    tx.update(storyBeats).set({ orderIndex: beat.orderIndex }).where(eq(storyBeats.id, neighbor.id)).run();
    return true;
  });
  if (moved) touchProject(found.projectId);
  return moved;
}

/**
 * Susun ulang semua babak sekaligus. `beatIds` harus berisi tepat semua id
 * babak storyline itu (urutan baru). Mengembalikan babak dalam urutan baru.
 */
export async function reorderBeats(
  storylineId: string,
  beatIds: string[],
): Promise<
  { ok: true; beats: StoryBeat[] } | { ok: false; reason: "not_found" | "mismatch" }
> {
  const storyline = getDb().select().from(storylines).where(eq(storylines.id, storylineId)).get();
  if (!storyline) return { ok: false, reason: "not_found" };

  const current = beatsOf(storylineId).map((b) => b.id);
  const sameSet =
    beatIds.length === current.length &&
    new Set(beatIds).size === beatIds.length &&
    beatIds.every((id) => current.includes(id));
  if (!sameSet) return { ok: false, reason: "mismatch" };

  getDb().transaction((tx) => {
    beatIds.forEach((id, index) => {
      tx.update(storyBeats).set({ orderIndex: index }).where(eq(storyBeats.id, id)).run();
    });
  });
  touchProject(storyline.projectId);
  return { ok: true, beats: beatsOf(storylineId) };
}
