import type { Scene, SceneStatus, Storyboard } from "@/lib/types";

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
      ],
      [
        "Close-up mesin espresso menyemburkan uap. Dimas mencicip, wajahnya meringis.",
        "Percobaan pertama: terlalu pahit.",
        "Percobaan #1",
        7,
      ],
      [
        "Cangkir kedua, kopi tampak pucat dan encer. Dimas menghela napas, menuang ke wastafel.",
        "Kedua: terlalu encer.",
        "Percobaan #2",
        8,
      ],
      [
        "Asap mengepul dari wajan sangrai, biji kopi menghitam. Ponsel bergetar: pesan dari pemilik gedung.",
        "Ketiga: gosong. Dan waktuku tinggal seminggu.",
        "7 hari lagi",
        7,
      ],
      [
        "Malam hari, lampu meja menerangi halaman terakhir buku. Jari Dimas berhenti di sebuah catatan kecil.",
        "Di halaman terakhir, Nenek menulis satu kalimat.",
        "\"Sangrai pelan, tunggu sampai biji bernyanyi\"",
        8,
      ],
      [
        "Montase lambat: api kecil, biji kopi diaduk sabar, Dimas memejamkan mata mendengar bunyi letupan biji.",
        "Kali ini aku tidak terburu-buru.",
        "",
        7,
      ],
      [
        "Pagi berikutnya, pelanggan pertama menyeruput kopi lalu terdiam. Dimas menahan napas di balik meja bar.",
        "\"Rasanya seperti kafe ini 20 tahun lalu.\"",
        "",
        8,
      ],
      [
        "Wide shot dari luar: antrean terbentuk di depan pintu kafe, papan \"Buka\" dibalik.",
        "Ternyata resep terbaik Nenek adalah kesabaran.",
        "Resep Kopi Nenek",
        7,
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
