import Link from "next/link";
import { BookOpenTextIcon, ClapperboardIcon, ScissorsIcon } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import type { Project } from "@/lib/types";

export function EditorNoProjects() {
  return (
    <EmptyState
      icon={ScissorsIcon}
      title="Belum ada video untuk diedit"
      body="Editor bekerja dari video utuh hasil gabungan klip. Mulai dengan menulis ide di Ruang Cerita."
    >
      <Button asChild>
        <Link href="/">
          <BookOpenTextIcon />
          Ke Ruang Cerita
        </Link>
      </Button>
    </EmptyState>
  );
}

/** Proyek belum punya video utuh yang berhasil digabung. */
export function EditorNeedsVideo({ project, rendering }: { project: Project; rendering: boolean }) {
  return (
    <EmptyState
      icon={ScissorsIcon}
      title={rendering ? `${project.title} sedang digabung` : `${project.title} belum punya video utuh`}
      body={
        rendering
          ? "Video utuh pertama sedang disusun dari klip. Editor terbuka begitu penggabungan selesai."
          : "Editor bekerja dari video utuh. Buat klip semua adegan lalu gabungkan di halaman Video."
      }
    >
      <Button asChild>
        <Link href={`/video?proyek=${project.id}`}>
          <ClapperboardIcon />
          Ke Video
        </Link>
      </Button>
    </EmptyState>
  );
}
