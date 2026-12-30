# Desain KOTAK TANYA Studio

Satu halaman ini menjelaskan aturan tampilan studio, angkanya, dan alasannya. Sumber kebenarannya `static/style.css` bagian `:root`; `tests/design_test.py` menolak nilai di luar aturan ini.

## Empat aturan bentuk

Orang tidak perlu menebak, karena bentuk selalu berarti hal yang sama.

| Bentuk | Artinya |
| --- | --- |
| Pil | bisa ditekan |
| Persegi bersudut 8 px | bisa diisi |
| Titik dan kata berwarna | status, tidak bisa ditekan |
| Kotak kecil berwarna | pembicara, warnanya sama di naskah, gelombang suara, dan timeline |

Biru hanya untuk tindakan utama dan pilihan yang sedang aktif. Setiap layar punya satu tombol biru.

## Token

**Jarak**: 4, 8, 12, 16, 24, 32, 48 px (`--s1` sampai `--s7`).

| Pakai | Jarak |
| --- | --- |
| label ke kolomnya, ikon rapat | 4 |
| antar tombol, antar baris dialog | 8 |
| kolom dalam satu kelompok | 12 |
| antar isian, antar kartu, isi panel editor | 16 |
| isi kartu, antar kelompok | 24 |
| tepi halaman | 32, bawah 48 |

**Huruf**: Inter untuk semuanya, angka selalu selebar sama (`tabular-nums`). JetBrains Mono hanya untuk kode dan log. Baloo hanya untuk logo.

| Token | Ukuran / tinggi baris | Tebal | Pakai |
| --- | --- | --- | --- |
| `--t1` | 12 / 16 | 400, label 500 | label, keterangan, penggaris waktu |
| `--t2` | 14 / 20 | 400, tombol 500 | isi, isian, tombol |
| `--t3` | 16 / 24 | 600 | judul kartu |
| `--t4` | 20 / 28 | 600 | judul panel dan dialog |
| `--t5` | 28 / 32 | 600 | judul halaman |

**Radius**: 4 penanda kecil, 8 isian dan blok timeline, 16 permukaan dan dialog, penuh untuk tombol.

**Kedalaman**: permukaan biasa datar dengan garis 1 px. Bayangan (`--e1`) hanya untuk yang benar-benar melayang: menu, dialog, pemberitahuan, blok yang sedang diseret.

**Warna**: kanvas `#edf2fe`, permukaan putih, garis `#dbe3f5`, garis isian `#b9c5e2`, teks `#121a33` dan `#505d80`, aksen `#2456e6`. Hijau, jingga, dan merah hanya untuk status. Semua pasangan teks minimal 4,5 banding 1.

**Ukuran tombol**: 40 px di halaman, 32 px di editor. Di layar sentuh naik menjadi 48 dan 40 px.

## Keadaan

| Keadaan | Tampilan |
| --- | --- |
| Kursor di atas | latar biru muda, garis biru; tombol utama menjadi `#1c47c4` |
| Ditekan | garis atau latar `#173aa3` |
| Fokus papan ketik | garis luar biru 2 px dengan jarak 2 px |
| Kolom sedang diisi | garis biru dan lingkar 3 px |
| Tidak bisa dipakai | pudar 40 persen, tidak merespons |
| Terpilih | latar biru muda; blok timeline mendapat garis biru |

Varian tombol: `primary`, biasa (bergaris), `ghost`, dan `danger`. Tombol `primary danger` hanya ada di dialog konfirmasi hapus.

## Ikon

Lucide, kotak 24, garis 2, tampil 16 px. Satu ikon satu arti. Tombol yang sudah punya kata tidak diberi ikon, kecuali tambah, unggah, dan Claude. Tombol tanpa kata hanya untuk yang sudah umum: undo, redo, putar, dengar, hapus, tambah, kurang, dan lainnya. Semuanya punya `title` dan `aria-label`.

## Sebelum dan sesudah

| Dulu | Sekarang | Alasan |
| --- | --- | --- |
| 14 ukuran huruf, 21 radius, 17 bayangan, jarak bebas | 5, 4, 1, dan 7 | Perbedaan kecil yang tidak berarti terbaca sebagai berantakan |
| Halaman proyek menampilkan semua langkah sekaligus, nomor meloncat dari 4 ke 6 | Satu langkah satu layar, tab langkah selalu lengkap | Pemetaan: tab yang aktif adalah yang terlihat. Langkah yang belum bisa dibuka menjelaskan sebabnya |
| Empat pilihan di adegan tanpa label | Babak, Tempat, Kamera, Ekspresi, Durasi berlabel | Tidak perlu menebak arti pilihan |
| Kepala editor berisi 8 ikon tanpa kata | Simpan, Render final, dan menu ⋯ yang menjelaskan tiap pilihan | Yang jarang dipakai tidak bersaing dengan yang utama |
| Dua tombol utama di editor, biru dan hitam | Satu biru | Satu layar satu tujuan |
| Lencana "tts" di setiap baris | Lencana hanya untuk pengecualian: rekaman, belum ada audio, suara khusus | Yang selalu ada tidak memberi informasi |
| "Pratinjau", "pratinjau bersih", dan pilihan versi menyatakan hal yang sama | Satu pilihan versi | Satu fakta satu tempat |
| Dialog bawaan browser, "Batal = buat episode baru" | "Ganti ep01", "Buat episode baru", "Batal" | Tombol menyebut akibatnya; Batal selalu berarti tidak terjadi apa-apa |
| Lima ikon per akun di panel admin | Satu menu berisi kata | Tindakan berbahaya terbaca sebelum ditekan |
| "Generate", "Susun", "Pecah", "Regenerasi" | "Buat" | Satu kata untuk satu tindakan, sama di tombol dan di daftar job |
| `ANTHROPIC_API_KEY`, Three.js, dan ffmpeg disebut di layar pengguna | Dihapus dari layar itu | Pengguna membuat video, bukan mengurus server |
| Panel kaca di dalam panel kaca, gradasi, latar beralur | Permukaan datar dipisah garis | Video menjadi hal paling berwarna di layar |

Fungsi, alamat halaman, API, dan data tidak berubah. Yang ikut berubah hanya nama job dan nama versi video, supaya sama dengan tulisan di tombolnya.
