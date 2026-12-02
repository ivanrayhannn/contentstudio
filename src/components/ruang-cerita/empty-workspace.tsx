import { PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { NewProjectDialog } from "@/components/ruang-cerita/new-project-dialog";

const STEPS = [
  { title: "Tulis satu ide", body: "Siapa tokohnya dan apa yang terjadi — 1–3 kalimat cukup." },
  { title: "Buat storyline", body: "AI menyusunnya jadi pembuka, konflik, dan penutup." },
  { title: "Rapikan sesukamu", body: "Sunting kalimat, tambah poin, atur urutannya." },
];

/** Tampilan awal saat belum ada proyek sama sekali. */
export function EmptyWorkspace() {
  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center gap-8 p-6 md:p-10">
      <div className="space-y-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Mulai dari sini
        </p>
        <h2 className="font-heading text-2xl font-semibold tracking-tight text-balance">
          Dari satu ide ke storyline rapi dalam satu sesi
        </h2>
        <p className="text-sm text-muted-foreground text-pretty">
          Semua proyek tersimpan di komputer ini. Tidak perlu akun.
        </p>
      </div>

      <ol className="space-y-4">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full border text-xs font-medium tabular-nums">
              {i + 1}
            </span>
            <div>
              <p className="text-sm font-medium">{step.title}</p>
              <p className="text-sm text-muted-foreground">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <div>
        <NewProjectDialog>
          <Button size="lg">
            <PlusIcon />
            Buat proyek pertama
          </Button>
        </NewProjectDialog>
      </div>
    </div>
  );
}
