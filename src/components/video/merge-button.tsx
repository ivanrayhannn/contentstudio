"use client";

import { useTransition, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { CombineIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";

import { mergeVideoAction } from "@/app/actions/video";
import { Button } from "@/components/ui/button";

/** Gabungkan klip siap jadi video utuh (versi baru). Aman ditekan dua kali. */
export function MergeButton({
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
          const result = await mergeVideoAction(projectId);
          if (!result.ok) {
            toast.error("Belum bisa menggabung video", { description: result.error });
          } else if (!result.reused) {
            toast.success(`Menggabung video versi ${result.version}`, {
              description: "Klip disusun sesuai urutan storyboard, lalu ditambah narasi & musik.",
            });
          }
          router.refresh();
        })
      }
    >
      {pending ? <Loader2Icon className="animate-spin" /> : <CombineIcon />}
      {children}
    </Button>
  );
}
