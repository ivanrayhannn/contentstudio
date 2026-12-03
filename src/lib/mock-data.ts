import type { AiJob, Project, Storyline } from "@/lib/types";

/**
 * Data tiruan untuk fase frontend.
 *
 * - `sampleProjects`: contoh proyek untuk `npm run db:seed` — proyek sendiri
 *   sudah tersimpan di SQLite.
 * - Storyline & job AI masih hidup di memori sampai backend-nya tersedia.
 *   Keduanya merujuk proyek contoh lewat `projectId`.
 *
 * Data memori disalin ke satu store di `globalThis`, karena Next.js bisa
 * memuat modul ini lebih dari sekali (bundle server action vs. bundle
 * halaman). Tanpa itu, perubahan lewat action tidak terlihat di halaman.
 */

export const sampleProjects: Project[] = [
  {
    id: "prj_barista",
    title: "Resep Kopi Nenek",
    idea: "Seorang barista muda menemukan buku resep kopi tulisan tangan neneknya di gudang kafe, lalu mencoba meracik ulang resep yang sudah lama hilang.",
    platform: "tiktok",
    targetDuration: 60,
    tone: "Hangat & nostalgia",
    status: "in_progress",
    modelProvider: "anthropic",
    createdAt: "2026-11-28T09:12:00+07:00",
    updatedAt: "2026-12-01T20:45:00+07:00",
  },
  {
    id: "prj_ojol",
    title: "Penumpang Terakhir",
    idea: "Pengemudi ojol menerima order terakhir jam 2 pagi dari penumpang yang ternyata guru SD-nya dulu.",
    platform: "reels",
    targetDuration: 30,
    tone: "Haru",
    status: "draft",
    modelProvider: "google",
    createdAt: "2026-11-30T14:03:00+07:00",
    updatedAt: "2026-12-02T08:10:00+07:00",
  },
  {
    id: "prj_sawah",
    title: "Drone di Atas Sawah",
    idea: "Anak petani merakit drone dari barang bekas untuk memantau sawah ayahnya dan akhirnya membantu seluruh desa.",
    platform: "youtube",
    targetDuration: 60,
    tone: "Inspiratif",
    status: "draft",
    modelProvider: "openai",
    createdAt: "2026-11-25T19:30:00+07:00",
    updatedAt: "2026-11-29T21:00:00+07:00",
  },
  {
    id: "prj_kos",
    title: "Kamar Kos Nomor 7",
    idea: "Mahasiswa baru pindah ke kamar kos yang konon selalu ditinggal penghuninya dalam seminggu — ternyata alasannya jauh dari seram.",
    platform: "tiktok",
    targetDuration: 30,
    tone: "Misteri",
    status: "draft",
    modelProvider: "anthropic",
    createdAt: "2026-12-02T07:45:00+07:00",
    updatedAt: "2026-12-02T07:45:00+07:00",
  },
  {
    id: "prj_pasar",
    title: "Pasar Pagi Bu Tini",
    idea: "Sehari bersama pedagang sayur paling cerewet di pasar yang diam-diam membiayai sekolah tiga anak tetangganya.",
    platform: "youtube",
    targetDuration: 60,
    tone: "Dokumenter",
    status: "completed",
    modelProvider: "anthropic",
    createdAt: "2026-11-10T06:20:00+07:00",
    updatedAt: "2026-11-18T16:40:00+07:00",
  },
];

const seedStorylines: Storyline[] = [
  {
    id: "stl_barista_v2",
    projectId: "prj_barista",
    title: "Resep Kopi Nenek",
    summary:
      "Dimas, barista yang hampir menyerah pada kafe warisan keluarganya, menemukan resep rahasia nenek dan belajar bahwa rasa terbaik datang dari kesabaran.",
    version: 2,
    createdAt: "2026-12-01T20:45:00+07:00",
    beats: [
      {
        id: "beat_b1",
        storylineId: "stl_barista_v2",
        orderIndex: 0,
        label: "hook",
        content:
          "Kafe sepi, kursi terbalik di atas meja. Dimas menemukan buku lusuh bertuliskan \"Jangan dibuka sebelum kau siap\" — tulisan tangan neneknya.",
        durationEstimate: 8,
      },
      {
        id: "beat_b2",
        storylineId: "stl_barista_v2",
        orderIndex: 1,
        label: "konflik",
        content:
          "Tiga kali mencoba, tiga kali gagal: terlalu pahit, terlalu encer, gosong. Pemilik gedung memberi waktu seminggu sebelum kafe ditutup.",
        durationEstimate: 22,
      },
      {
        id: "beat_b3",
        storylineId: "stl_barista_v2",
        orderIndex: 2,
        label: "konflik",
        content:
          "Di halaman terakhir ada catatan kecil: \"Sangrai pelan, tunggu sampai biji bernyanyi.\" Dimas mengulang semuanya dari awal, kali ini tanpa terburu-buru.",
        durationEstimate: 15,
      },
      {
        id: "beat_b4",
        storylineId: "stl_barista_v2",
        orderIndex: 3,
        label: "penutup",
        content:
          "Pelanggan pertama menyeruput dan terdiam — \"Rasanya seperti kafe ini 20 tahun lalu.\" Antrean mulai terbentuk di depan pintu.",
        durationEstimate: 15,
      },
    ],
  },
  {
    id: "stl_pasar_v1",
    projectId: "prj_pasar",
    title: "Pasar Pagi Bu Tini",
    summary:
      "Potret Bu Tini, pedagang sayur yang galak di depan tapi penuh kasih di belakang layar.",
    version: 1,
    createdAt: "2026-11-12T10:00:00+07:00",
    beats: [
      {
        id: "beat_p1",
        storylineId: "stl_pasar_v1",
        orderIndex: 0,
        label: "hook",
        content:
          "Jam 4 pagi, suara Bu Tini sudah terdengar dari ujung lorong: \"Cabai naik, jangan protes!\"",
        durationEstimate: 6,
      },
      {
        id: "beat_p2",
        storylineId: "stl_pasar_v1",
        orderIndex: 1,
        label: "konflik",
        content:
          "Pembeli menawar habis-habisan, pemasok telat, hujan turun. Tapi setiap jam 7 ia menyisihkan uang di amplop cokelat.",
        durationEstimate: 30,
      },
      {
        id: "beat_p3",
        storylineId: "stl_pasar_v1",
        orderIndex: 2,
        label: "penutup",
        content:
          "Amplop itu sampai di tangan tiga anak berseragam yang berlari ke sekolah. Bu Tini kembali berteriak soal harga cabai.",
        durationEstimate: 24,
      },
    ],
  },
];

const seedJobs: AiJob[] = [
  {
    id: "job_barista_storyline",
    projectId: "prj_barista",
    jobType: "storyline",
    status: "done",
    progress: 100,
    errorMessage: null,
    tokensUsed: 1840,
    startedAt: "2026-12-01T20:44:10+07:00",
    finishedAt: "2026-12-01T20:44:52+07:00",
  },
  {
    id: "job_ojol_storyline",
    projectId: "prj_ojol",
    jobType: "storyline",
    status: "running",
    progress: 60,
    errorMessage: null,
    tokensUsed: null,
    startedAt: "2026-12-02T08:10:00+07:00",
    finishedAt: null,
  },
  {
    id: "job_sawah_storyline",
    projectId: "prj_sawah",
    jobType: "storyline",
    status: "failed",
    progress: 0,
    errorMessage: "Batas kuota API OpenAI tercapai. Coba lagi atau ganti penyedia model.",
    tokensUsed: null,
    startedAt: "2026-11-29T20:58:00+07:00",
    finishedAt: "2026-11-29T20:58:30+07:00",
  },
  {
    id: "job_pasar_storyline",
    projectId: "prj_pasar",
    jobType: "storyline",
    status: "done",
    progress: 100,
    errorMessage: null,
    tokensUsed: 1320,
    startedAt: "2026-11-12T09:59:20+07:00",
    finishedAt: "2026-11-12T09:59:58+07:00",
  },
];

/** Jadwal job tiruan: status & progres dihitung dari waktu yang sudah berlalu. */
export interface JobSimulation {
  startMs: number;
  /** Lama di status `queued`. */
  queuedMs: number;
  /** Lama di status `running` sebelum `done`. */
  runMs: number;
  /** Bila diisi, job gagal begitu progres mencapai angka ini. */
  failAtProgress?: number;
  failMessage?: string;
}

/** Pengaturan khusus mode data tiruan. */
export interface SimulationSettings {
  /** Job baru dibuat gagal di tengah jalan — untuk menguji penanganan error. */
  failJobs: boolean;
  /** Daftar proyek tampil kosong (data tidak dihapus) — untuk melihat tampilan awal. */
  emptyWorkspace: boolean;
}

export const DEFAULT_SIMULATION_SETTINGS: SimulationSettings = {
  failJobs: false,
  emptyWorkspace: false,
};

export const SIM_QUEUED_MS = 1_200;
export const SIM_RUN_MS = 6_000;

interface MockStore {
  storylines: Storyline[];
  jobs: AiJob[];
  simulations: Record<string, JobSimulation>;
  settings: SimulationSettings;
}

const globalStore = globalThis as typeof globalThis & {
  __studioCeritaMock?: MockStore;
};

const store = (globalStore.__studioCeritaMock ??= {
  storylines: structuredClone(seedStorylines),
  jobs: structuredClone(seedJobs),
  // Job seed yang "Diproses 60%" ikut berjalan sejak server dinyalakan.
  simulations: {
    job_ojol_storyline: {
      startMs: Date.now() - (SIM_QUEUED_MS + SIM_RUN_MS * 0.6),
      queuedMs: SIM_QUEUED_MS,
      runMs: SIM_RUN_MS,
    },
  },
  settings: { ...DEFAULT_SIMULATION_SETTINGS },
});

// Store lama (mis. dari HMR saat dev) mungkin dibuat sebelum field ini ada.
store.simulations ??= {};
store.settings ??= { ...DEFAULT_SIMULATION_SETTINGS };
// Lengkapi field baru di tempat — jangan ganti objeknya, karena modul ini bisa
// dievaluasi lebih dari sekali dan semua salinan harus memegang objek yang sama.
for (const [key, value] of Object.entries(DEFAULT_SIMULATION_SETTINGS)) {
  if (!(key in store.settings)) {
    (store.settings as unknown as Record<string, boolean>)[key] = value;
  }
}

export const mockStorylines = store.storylines;
export const mockJobs = store.jobs;
export const mockSimulations = store.simulations;
export const mockSettings = store.settings;
