import "server-only";

import { mockProjects, mockStorylines } from "@/lib/mock-data";
import type { StoryBeat } from "@/lib/types";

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
    const project = mockProjects.find((p) => p.id === storyline.projectId);
    if (project) project.updatedAt = new Date().toISOString();
    return beat;
  }
  return null;
}
