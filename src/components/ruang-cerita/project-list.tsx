"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PlusIcon, SearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JobStatusBadge } from "@/components/ruang-cerita/job-status";
import { NewProjectDialog } from "@/components/ruang-cerita/new-project-dialog";
import { ProjectActionsMenu } from "@/components/ruang-cerita/project-actions-menu";
import {
  formatDateTime,
  formatDuration,
  platformLabel,
  projectStatusLabel,
} from "@/lib/format";
import type { ProjectSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ProjectList({
  projects,
  selectedId,
}: {
  projects: ProjectSummary[];
  selectedId: string | null;
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) || p.idea.toLowerCase().includes(q),
    );
  }, [projects, query]);

  return (
    <section
      aria-label="Daftar proyek"
      className="flex min-h-0 flex-col border-b md:w-80 md:shrink-0 md:border-r md:border-b-0"
    >
      <div className="space-y-3 border-b p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h1 className="font-heading text-lg font-semibold tracking-tight">
              Ruang Cerita
            </h1>
            <span className="text-xs text-muted-foreground tabular-nums">
              {projects.length} proyek
            </span>
          </div>
          <NewProjectDialog>
            <Button size="sm">
              <PlusIcon />
              Proyek Baru
            </Button>
          </NewProjectDialog>
        </div>
        {projects.length > 0 && (
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul atau ide…"
              aria-label="Cari proyek"
              className="pl-8"
            />
          </div>
        )}
      </div>

      <ul className="max-h-[45dvh] min-h-0 flex-1 overflow-y-auto p-2 md:max-h-none">
        {filtered.map((p) => {
          const selected = p.id === selectedId;
          return (
            <li key={p.id} className="group relative">
              <Link
                href={`/?proyek=${p.id}`}
                scroll={false}
                aria-current={selected ? "true" : undefined}
                className={cn(
                  "block space-y-1.5 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted",
                  selected && "bg-muted",
                )}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-medium">{p.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDateTime(p.updatedAt)}
                  </span>
                </div>
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {p.idea}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span>{platformLabel[p.platform]}</span>
                  <span aria-hidden>·</span>
                  <span>{formatDuration(p.targetDuration)}</span>
                  <span aria-hidden>·</span>
                  <span>{projectStatusLabel[p.status]}</span>
                </div>
                {p.latestJob && p.latestJob.status !== "done" && (
                  <JobStatusBadge job={p.latestJob} />
                )}
              </Link>
              <ProjectActionsMenu
                project={p}
                size="icon-sm"
                className={cn(
                  "absolute right-2 bottom-2 bg-background/80 opacity-0 backdrop-blur-sm transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 max-md:opacity-100",
                  selected && "opacity-100",
                )}
              />
            </li>
          );
        })}

        {projects.length === 0 && (
          <li className="px-3 py-6 text-sm text-muted-foreground">
            Belum ada proyek. Proyek yang kamu buat akan muncul di sini.
          </li>
        )}

        {projects.length > 0 && filtered.length === 0 && (
          <li className="px-3 py-8 text-center text-sm text-muted-foreground">
            Tidak ada proyek yang cocok dengan “{query}”.
            <div className="mt-3">
              <Button variant="outline" size="sm" onClick={() => setQuery("")}>
                Hapus pencarian
              </Button>
            </div>
          </li>
        )}
      </ul>
    </section>
  );
}
