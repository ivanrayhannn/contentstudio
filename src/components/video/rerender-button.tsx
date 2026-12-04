"use client";

import { useTransition, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon, RefreshCwIcon } from "lucide-react";
import { toast } from "sonner";

import { rerenderClipsAction } from "@/app/actions/video";
import { Button } from "@/components/ui/button";

/**
 * Render ulang klip yang gagal: satu adegan (`sceneIds=[id]`) atau semua yang
 * gagal di proyek (`sceneIds` kosong). Aman ditekan dua kali.
 */
export function RerenderButton({
  projectId,
  sceneIds,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick"> & {
  projectId: string;
  sceneIds?: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      {...props}
      disabled={props.disabled || pending}
      aria-busy={pending || undefined}
      onClick={() =>
        startTransition(async () => {
          const result = await rerenderClipsAction(projectId, sceneIds);
          if (!result.ok) {
            toast.error("Belum bisa render ulang", { description: result.error });
            router.refresh();
            return;
          }
          const scenes = result.queued.join(", ");
          toast.success(
            result.queued.length === 1
              ? `Adegan ${scenes} diantrekan ulang`
              : `${result.queued.length} adegan diantrekan ulang`,
            {
              description:
                result.skippedIncomplete.length > 0
                  ? `Adegan ${result.skippedIncomplete.join(", ")} dilewati: deskripsi visualnya masih kosong.`
                  : undefined,
            },
          );
          router.refresh();
        })
      }
    >
      {pending ? <Loader2Icon className="animate-spin" /> : <RefreshCwIcon />}
      {children}
    </Button>
  );
}
