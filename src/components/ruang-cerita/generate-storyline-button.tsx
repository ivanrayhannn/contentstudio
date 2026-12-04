"use client";

import { useTransition, type ComponentProps, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";

import { generateStorylineAction, retryStorylineJobAction } from "@/app/actions/storyline";
import { Button } from "@/components/ui/button";

/**
 * Memicu job storyline untuk proyek. Dipakai untuk Buat Storyline / Buat Ulang;
 * dengan `retryJobId`, menjadi "Coba Lagi" untuk job yang gagal itu.
 */
export function GenerateStorylineButton({
  projectId,
  retryJobId,
  icon,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick"> & {
  projectId: string;
  retryJobId?: string;
  icon: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      {...props}
      disabled={props.disabled || pending}
      onClick={() =>
        startTransition(async () => {
          const result = retryJobId
            ? await retryStorylineJobAction(retryJobId)
            : await generateStorylineAction(projectId);
          if (!result.ok) {
            toast.error("Gagal memulai", { description: result.error });
            return;
          }
          router.refresh();
        })
      }
    >
      {pending ? <Loader2Icon className="animate-spin" /> : icon}
      {children}
    </Button>
  );
}
