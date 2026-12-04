import type { VideoSegment } from "@/lib/mock-videos";
import type { EditState, MusicTrack, TextOverlay, VideoVersion } from "@/lib/types";

/**
 * Data tiruan halaman Editor Video, selama tabel `video_versions` dan
 * `assets` belum ada. Versi video dibuat dari hasil gabung di halaman Video:
 * setiap versi gabungan baru otomatis punya edit state awal (klip utuh sesuai
 * urutan storyboard, teks di layar per adegan, narasi, musik latar bawaan).
 */

/** Pustaka musik latar bawaan (aset `audio`). */
export const MUSIC_LIBRARY: MusicTrack[] = [
  {
    id: "msc_akustik",
    title: "Akustik Pagi",
    mood: "hangat",
    durationSeconds: 150,
    fileUrl: "assets/music/akustik-pagi.mp3",
  },
  {
    id: "msc_lofi",
    title: "Lo-fi Senja",
    mood: "santai",
    durationSeconds: 180,
    fileUrl: "assets/music/lofi-senja.mp3",
  },
  {
    id: "msc_gamelan",
    title: "Gamelan Modern",
    mood: "dramatis",
    durationSeconds: 120,
    fileUrl: "assets/music/gamelan-modern.mp3",
  },
];

/** Teks di layar tampil paling lama ini per adegan pada edit state awal. */
const DEFAULT_TEXT_SECONDS = 4;

/**
 * Edit state awal dari potongan video hasil gabung: setiap klip utuh (tanpa
 * potong), teks di layar adegan jadi teks di awal klipnya (adegan pertama di
 * tengah sebagai judul, lainnya di bawah), narasi 100%, musik bawaan 30%.
 */
export function editStateFromSegments(segments: VideoSegment[], seed: string): EditState {
  const texts: TextOverlay[] = [];
  let cursor = 0;
  const clips = segments.map((seg, i) => {
    if (seg.onScreenText) {
      texts.push({
        id: `txt_${seed}_${i + 1}`,
        text: seg.onScreenText,
        start: cursor,
        duration: Math.min(DEFAULT_TEXT_SECONDS, seg.durationSeconds),
        position: i === 0 ? "center" : "bottom",
      });
    }
    cursor += seg.durationSeconds;
    return {
      id: `edc_${seed}_${i + 1}`,
      clipId: seg.clipId,
      sceneId: seg.sceneId,
      sceneNumber: seg.number,
      visualDescription: seg.visualDescription,
      narration: seg.narration,
      sourceDuration: seg.durationSeconds,
      trimStart: 0,
      trimEnd: seg.durationSeconds,
    };
  });
  return {
    clips,
    texts,
    audio: { narrationVolume: 100, musicId: MUSIC_LIBRARY[0].id, musicVolume: 30 },
  };
}

interface EditorMockStore {
  versions: VideoVersion[];
}

const globalStore = globalThis as typeof globalThis & {
  __studioCeritaEditor?: EditorMockStore;
};

/** Salinan kerja di memori proses (hilang saat server di-restart). */
export const editorMockStore = (globalStore.__studioCeritaEditor ??= { versions: [] });
