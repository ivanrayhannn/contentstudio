import Link from "next/link";

import { platformLabel } from "@/lib/format";
import type { ProjectSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Keadaan satu proyek di kolom pilih proyek. */
export interface ProjectPickerState {
  /** Titik penanda terisi (tahap ini sudah ada hasilnya). */
  ready: boolean;
  text: string;
  /** Baris tambahan, mis. "Perlu perhatian: 1 gagal". */
  note?: string;
  /** Warnai catatan sebagai error. */
  noteTone?: "muted" | "destructive";
}

/**
 * Kolom pilih proyek untuk halaman tahap (Storyboard, Video). Ruang Cerita
 * memakai daftar sendiri (dengan pencarian & aksi proyek).
 */
export function ProjectPicker({
  heading,
  countText,
  projects,
  selectedId,
  hrefBase,
  states,
}: {
  heading: string;
  /** Teks kecil di samping judul, mis. "2 dari 5 proyek siap". */
  countText: string;
  projects: ProjectSummary[];
  selectedId: string | null;
  /** Mis. "/storyboard" → tautan `/storyboard?proyek=<id>`. */
  hrefBase: string;
  states: Map<string, ProjectPickerState>;
}) {
  return (
    <section
      aria-label="Pilih proyek"
      className="flex min-h-0 flex-col border-b md:w-72 md:shrink-0 md:border-r md:border-b-0"
    >
      <div className="flex items-baseline gap-2 border-b p-4">
        <h1 className="font-heading text-lg font-semibold tracking-tight">{heading}</h1>
        <span className="text-xs text-muted-foreground tabular-nums">{countText}</span>
      </div>

      <ul className="max-h-[35dvh] min-h-0 flex-1 overflow-y-auto p-2 md:max-h-none">
        {projects.map((p) => {
          const selected = p.id === selectedId;
          const state = states.get(p.id);
          return (
            <li key={p.id}>
              <Link
                href={`${hrefBase}?proyek=${p.id}`}
                scroll={false}
                aria-current={selected ? "true" : undefined}
                className={cn(
                  "block space-y-1 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted",
                  selected && "bg-muted",
                )}
              >
                <span className="block truncate text-sm font-medium">{p.title}</span>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span
                    aria-hidden
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      state?.ready ? "bg-primary" : "bg-muted-foreground/40",
                    )}
                  />
                  {state?.text}
                  <span aria-hidden>·</span>
                  {platformLabel[p.platform]}
                </span>
                {state?.note && (
                  <span
                    className={cn(
                      "block pl-3 text-xs",
                      state.noteTone === "destructive" ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {state.note}
                  </span>
                )}
              </Link>
            </li>
          );
        })}

        {projects.length === 0 && (
          <li className="px-3 py-6 text-sm text-muted-foreground">Belum ada proyek.</li>
        )}
      </ul>
    </section>
  );
}
