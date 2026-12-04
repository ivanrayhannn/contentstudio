"use client";

import { useTransition, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { ClapperboardIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";

import { generateClipsAction } from "@/app/actions/video";
import { Button } from "@/components/ui/button";

/**
 * "Generate Video": antrekan klip untuk adegan yang belum punya klip. Status
 * tiap klip lalu diperbarui otomatis, dan video utuh digabung sendiri setelah
 * semua klip siap. Aman ditekan dua kali.
 */
export function GenerateButton({
  projectId,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick"> & { projectId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      {...props}
      disabled={props.disabled || pending}
      aria-busy={pending || undefined}
      onClick={() =>
        startTransition(async () => {
          const result = await generateClipsAction(projectId);
          if (!result.ok) {
            toast.error("Belum bisa generate video", { description: result.error });
          } else {
            const skipped = result.skippedIncomplete;
            toast.success(
              result.queued.length === 1
                ? `Klip adegan ${result.queued[0]} diantrekan`
                : `${result.queued.length} klip diantrekan`,
              {
                description:
                  skipped.length > 0
                    ? `Adegan ${skipped.join(", ")} dilewati: deskripsi visualnya masih kosong.`
                    : "Status diperbarui otomatis. Video utuh digabung setelah semua klip siap.",
              },
            );
          }
          router.refresh();
        })
      }
    >
      {pending ? <Loader2Icon className="animate-spin" /> : <ClapperboardIcon />}
      {children}
    </Button>
  );
}
