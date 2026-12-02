"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2Icon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { renameProjectAction, type RenameProjectState } from "@/app/actions/projects";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PROJECT_TITLE_MAX, validateProjectTitle } from "@/lib/validation/project";
import { cn } from "@/lib/utils";

interface ProjectRef {
  id: string;
  title: string;
}

/** Menu "…" proyek: ganti judul & hapus. Dipakai di daftar dan detail proyek. */
export function ProjectActionsMenu({
  project,
  className,
  size = "icon",
}: {
  project: ProjectRef;
  className?: string;
  size?: "icon" | "icon-sm";
}) {
  const [renameOpen, setRenameOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size={size}
            aria-label={`Opsi proyek ${project.title}`}
            className={className}
          >
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onSelect={() => setRenameOpen(true)}>
            <PencilIcon />
            Ganti judul
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onSelect={() =>
              toast.info("Hapus proyek belum tersambung.", {
                description: "Masih memakai data tiruan.",
              })
            }
          >
            <Trash2Icon />
            Hapus proyek
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-md">
          {/* Form dipasang ulang tiap dialog dibuka, jadi state action selalu bersih. */}
          <RenameProjectForm project={project} onDone={() => setRenameOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

const initialState: RenameProjectState = { status: "idle" };

function RenameProjectForm({
  project,
  onDone,
}: {
  project: ProjectRef;
  onDone: () => void;
}) {
  const [title, setTitle] = useState(project.title);
  const [clientError, setClientError] = useState<string | undefined>();
  const [state, formAction, pending] = useActionState(renameProjectAction, initialState);

  const error = clientError ?? (state.status === "error" ? state.error : undefined);
  const unchanged = title.trim() === project.title;

  useEffect(() => {
    if (state.status !== "success") return;
    toast.success("Judul diperbarui", { description: state.title });
    onDone();
  }, [state, onDone]);

  return (
    <form
      action={formAction}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        const found = validateProjectTitle(title);
        setClientError(found);
        if (found) e.preventDefault();
      }}
    >
      <DialogHeader>
        <DialogTitle>Ganti judul</DialogTitle>
        <DialogDescription>Ide, storyline, dan data lain tidak ikut berubah.</DialogDescription>
      </DialogHeader>

      <input type="hidden" name="projectId" value={project.id} />
      <div className="space-y-2">
        <Label htmlFor={`rename-${project.id}`}>Judul</Label>
        <Input
          id={`rename-${project.id}`}
          name="title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setClientError(undefined);
          }}
          onFocus={(e) => e.currentTarget.select()}
          maxLength={PROJECT_TITLE_MAX}
          autoComplete="off"
          autoFocus
          aria-invalid={!!error}
          aria-describedby={error ? `rename-${project.id}-error` : undefined}
          className={cn(error && "border-destructive")}
        />
        {error && (
          <p id={`rename-${project.id}-error`} className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Batal
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending || unchanged}>
          {pending && <Loader2Icon className="animate-spin" />}
          Simpan
        </Button>
      </DialogFooter>
    </form>
  );
}
