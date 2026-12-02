"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";

import {
  createProjectAction,
  type CreateProjectState,
} from "@/app/actions/projects";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  PROJECT_IDEA_MAX,
  PROJECT_TITLE_MAX,
  type NewProjectErrors,
  validateNewProject,
} from "@/lib/validation/project";
import { cn } from "@/lib/utils";

const initialState: CreateProjectState = { status: "idle" };

/** Dialog "Proyek Baru": judul + ide cerita. `children` menjadi tombol pemicu. */
export function NewProjectDialog({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [idea, setIdea] = useState("");
  const [clientErrors, setClientErrors] = useState<NewProjectErrors>({});
  const [state, formAction, pending] = useActionState(createProjectAction, initialState);

  const errors: NewProjectErrors = {
    ...(state.status === "error" ? state.errors : {}),
    ...clientErrors,
  };

  useEffect(() => {
    if (state.status !== "success") return;
    setOpen(false);
    setTitle("");
    setIdea("");
    setClientErrors({});
    toast.success("Proyek dibuat", { description: state.title });
    router.push(`/?proyek=${state.projectId}`, { scroll: false });
  }, [state, router]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const found = validateNewProject({ title, idea });
    setClientErrors(found);
    if (Object.keys(found).length > 0) e.preventDefault();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setClientErrors({});
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form action={formAction} onSubmit={handleSubmit} noValidate className="space-y-5">
          <DialogHeader>
            <DialogTitle>Proyek baru</DialogTitle>
            <DialogDescription>
              Mulai dari satu ide. Storyline bisa langsung disusun setelahnya.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="project-title">Judul</Label>
            <Input
              id="project-title"
              name="title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (clientErrors.title) setClientErrors((c) => ({ ...c, title: undefined }));
              }}
              placeholder="mis. Resep Kopi Nenek"
              maxLength={PROJECT_TITLE_MAX}
              autoComplete="off"
              autoFocus
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? "project-title-error" : undefined}
            />
            {errors.title && (
              <p id="project-title-error" className="text-xs text-destructive">
                {errors.title}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="project-idea">Ide cerita</Label>
              <span
                className={cn(
                  "text-xs tabular-nums text-muted-foreground",
                  idea.length >= PROJECT_IDEA_MAX && "text-destructive",
                )}
              >
                {idea.length}/{PROJECT_IDEA_MAX}
              </span>
            </div>
            <Textarea
              id="project-idea"
              name="idea"
              value={idea}
              onChange={(e) => {
                setIdea(e.target.value);
                if (clientErrors.idea) setClientErrors((c) => ({ ...c, idea: undefined }));
              }}
              placeholder="mis. Seorang barista menemukan resep kopi tulisan tangan neneknya dan mencoba meraciknya ulang."
              maxLength={PROJECT_IDEA_MAX}
              rows={5}
              aria-invalid={!!errors.idea}
              aria-describedby={errors.idea ? "project-idea-error" : "project-idea-hint"}
            />
            {errors.idea ? (
              <p id="project-idea-error" className="text-xs text-destructive">
                {errors.idea}
              </p>
            ) : (
              <p id="project-idea-hint" className="text-xs text-muted-foreground">
                Siapa tokohnya, apa yang terjadi, dan kenapa menarik — 1–3 kalimat cukup.
              </p>
            )}
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Batal
              </Button>
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2Icon className="animate-spin" />}
              Buat Proyek
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
