import type { AiJob, Scene, SceneStatus, Storyboard, Storyline } from "@/lib/types";

/**
 * Storyboard tiruan untuk halaman Papan Adegan, selama tabel `storyboards`
 * dan `scenes` belum ada. Terkait ke storyline contoh dari `npm run db:seed`
 * (`stl_barista_v2`, `stl_pasar_v1`); storyline lain belum punya storyboard.
 * Bentuknya kontrak yang nanti diisi backend dari SQLite.
 */

type SceneSeed = [
  visualDescription: string,
  narration: string,
  onScreenText: string,
  durationSeconds: number,
  status?: SceneStatus,
];

function scenes(storyboardId: string, prefix: string, seeds: SceneSeed[]): Scene[] {
  return seeds.map(([visualDescription, narration, onScreenText, durationSeconds, status], i) => ({
    id: `scn_${prefix}${i + 1}`,
    storyboardId,
    orderIndex: i,
    visualDescription,
    narration,
    onScreenText,
    durationSeconds,
    status: status ?? "pending",
  }));
}

export const sampleStoryboards: Storyboard[] = [
  {
    id: "sbd_barista_v1",
    storylineId: "stl_barista_v2",
    version: 1,
    createdAt: "2026-12-02T09:15:00+07:00",
    scenes: scenes("sbd_barista_v1", "b", [
      [
        "Kafe kosong di pagi hari, kursi terbalik di atas meja. Kamera pelan mendekat ke rak berdebu, tangan Dimas menarik sebuah buku lusuh.",
        "Kafe ini hampir tutup. Lalu aku menemukan buku Nenek.",
        "\"Jangan dibuka sebelum kau siap\"",
        8,
        "rendered",
      ],
      [
        "Close-up mesin espresso menyemburkan uap. Dimas mencicip, wajahnya meringis.",
        "Percobaan pertama: terlalu pahit.",
        "Percobaan #1",
        7,
        "rendered",
      ],
      [
        "Cangkir kedua, kopi tampak pucat dan encer. Dimas menghela napas, menuang ke wastafel.",
        "Kedua: terlalu encer.",
        "Percobaan #2",
        8,
        "rendered",
      ],
      [
        "Asap mengepul dari wajan sangrai, biji kopi menghitam. Ponsel bergetar: pesan dari pemilik gedung.",
        "Ketiga: gosong. Dan waktuku tinggal seminggu.",
        "7 hari lagi",
        7,
        "rendered",
      ],
      [
        "Malam hari, lampu meja menerangi halaman terakhir buku. Jari Dimas berhenti di sebuah catatan kecil.",
        "Di halaman terakhir, Nenek menulis satu kalimat.",
        "\"Sangrai pelan, tunggu sampai biji bernyanyi\"",
        8,
        "rendered",
      ],
      [
        "Montase lambat: api kecil, biji kopi diaduk sabar, Dimas memejamkan mata mendengar bunyi letupan biji.",
        "Kali ini aku tidak terburu-buru.",
        "",
        7,
        "rendered",
      ],
      [
        "Pagi berikutnya, pelanggan pertama menyeruput kopi lalu terdiam. Dimas menahan napas di balik meja bar.",
        "\"Rasanya seperti kafe ini 20 tahun lalu.\"",
        "",
        8,
        "rendered",
      ],
      [
        "Wide shot dari luar: antrean terbentuk di depan pintu kafe, papan \"Buka\" dibalik.",
        "Ternyata resep terbaik Nenek adalah kesabaran.",
        "Resep Kopi Nenek",
        7,
        "rendered",
      ],
    ]),
  },
  {
    id: "sbd_pasar_v1",
    storylineId: "stl_pasar_v1",
    version: 1,
    createdAt: "2026-11-13T08:30:00+07:00",
    scenes: scenes("sbd_pasar_v1", "p", [
      [
        "Lorong pasar masih gelap jam 4 pagi, lampu petromaks menyala. Bu Tini berdiri di balik tumpukan cabai, berkacak pinggang.",
        "\"Cabai naik, jangan protes!\"",
        "04.00 WIB",
        6,
        "rendered",
      ],
      [
        "Seorang pembeli menunjuk-nunjuk tomat, Bu Tini menggeleng keras sambil menimbang.",
        "Setiap pagi, tawar-menawar tanpa ampun.",
        "",
        10,
        "rendered",
      ],
      [
        "Bu Tini menelepon dengan kesal di samping keranjang kosong; truk pemasok belum datang.",
        "Pemasok telat lagi.",
        "",
        10,
        "rendered",
      ],
      [
        "Hujan deras, terpal bocor. Bu Tini menutup dagangan dengan plastik, bajunya basah.",
        "Hujan pun ikut menguji.",
        "",
        10,
        "failed",
      ],
      [
        "Jam 7, di sudut lapak, Bu Tini diam-diam menyelipkan lembaran uang ke amplop cokelat.",
        "Tapi setiap jam tujuh, ada yang ia sisihkan.",
        "07.00 WIB",
        8,
        "queued",
      ],
      [
        "Tiga anak berseragam merah-putih menerima amplop di gerbang sekolah, lalu berlari masuk sambil tertawa.",
        "Untuk mereka yang harus tetap sekolah.",
        "",
        8,
      ],
      [
        "Kembali ke pasar: Bu Tini berteriak lagi soal harga cabai, kali ini sambil tersenyum tipis.",
        "\"Cabai naik, jangan protes!\"",
        "Pasar Pagi Bu Tini",
        8,
      ],
    ]),
  },
];

/* -------------------------------------------------------------------------- */
/* Job "Buat Storyboard" tiruan                                                */
/* -------------------------------------------------------------------------- */

/**
 * Lama job tiruan: menunggu sebentar, lalu progres naik sampai selesai.
 * Progres dihitung dari jam saat dibaca, jadi tidak perlu worker.
 */
export const MOCK_STORYBOARD_QUEUE_MS = 800;
export const MOCK_STORYBOARD_RUN_MS = 6_000;
/** Bila simulasi gagal aktif, job berhenti di progres ini. */
export const MOCK_STORYBOARD_FAIL_AT = 40;

export const MOCK_STORYBOARD_ERRORS = [
  "Layanan AI tidak merespons saat memecah adegan (timeout). Coba lagi sebentar lagi.",
  "Batas kuota API tercapai. Coba lagi nanti atau ganti penyedia model.",
  "Hasil AI tidak sesuai format storyboard (JSON tidak valid). Coba lagi.",
];

export interface MockStoryboardJob extends AiJob {
  jobType: "storyboard";
  /** Storyline yang dipecah (versi saat tombol ditekan). */
  storylineId: string;
  /** Diisi saat job dibuat bila simulasi "job gagal" aktif. */
  failMessage: string | null;
}

interface StoryboardMockStore {
  jobs: MockStoryboardJob[];
  /** Semua storyboard: salinan `sampleStoryboards` + hasil job, bisa disunting. */
  storyboards: Storyboard[];
  failures: number;
  /** Berkas penyimpanan lokal sudah dibaca (sekali per proses). */
  loaded: boolean;
  /** Waktu terakhir papan ditulis ke disk. */
  savedAt: string | null;
  /** Pesan gagal simpan terakhir; `null` setelah berhasil menulis lagi. */
  saveError: string | null;
}

const globalStore = globalThis as typeof globalThis & {
  __studioCeritaStoryboards?: StoryboardMockStore;
};

/**
 * Salinan kerja di memori proses. Lapisan data (`src/lib/data/storyboards.ts`)
 * memuatnya dari penyimpanan lokal saat pertama dipakai dan menulis ulang
 * setiap ada perubahan.
 */
export const storyboardMockStore = (globalStore.__studioCeritaStoryboards ??= {
  jobs: [],
  storyboards: structuredClone(sampleStoryboards),
  failures: 0,
  loaded: false,
  savedAt: null,
  saveError: null,
});

const SHOTS = ["Wide shot", "Medium shot", "Close-up", "Detail shot"];

function splitSentences(text: string): string[] {
  const parts = text
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  // Babak kosong menghasilkan adegan tanpa visual (ditandai "belum lengkap").
  return parts.length > 0 ? parts : [""];
}

/** Bagi `total` detik jadi `n` bagian bulat yang hampir sama. */
function splitSeconds(total: number, n: number): number[] {
  const base = Math.floor(total / n);
  const extra = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

/**
 * Pecah storyline jadi adegan 5–10 detik: tiap babak dibagi menurut durasinya,
 * kalimat babak dipakai bergiliran sebagai narasi. Pengganti AI selama tiruan.
 */
export function draftStoryboard(storyline: Storyline, id: string, version: number, createdAt: string): Storyboard {
  const seeds: SceneSeed[] = [];
  storyline.beats.forEach((beat, beatIndex) => {
    const n = Math.max(1, Math.ceil(beat.durationEstimate / 10));
    const sentences = splitSentences(beat.content);
    splitSeconds(beat.durationEstimate, n).forEach((seconds, i) => {
      const sentence = sentences[i % sentences.length];
      const first = beatIndex === 0 && i === 0;
      const last = beatIndex === storyline.beats.length - 1 && i === n - 1;
      seeds.push([
        sentence ? `${SHOTS[seeds.length % SHOTS.length]}: ${sentence}` : "",
        sentence,
        first || last ? storyline.title : "",
        seconds,
      ]);
    });
  });
  return { id, storylineId: storyline.id, version, createdAt, scenes: scenes(id, `${id.slice(-4)}_`, seeds) };
}
