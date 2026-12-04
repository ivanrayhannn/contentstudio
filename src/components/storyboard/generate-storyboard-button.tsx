"use client";

import { useTransition, type ComponentProps, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";

import { generateStoryboardAction } from "@/app/actions/storyboard";
import { Button } from "@/components/ui/button";

/**
 * Memicu job "Buat Storyboard" untuk proyek (Buat Storyboard / Buat Ulang /
 * Coba Lagi). Selama job berjalan, kirim `busy` agar tombol terkunci.
 */
export function GenerateStoryboardButton({
  projectId,
  busy = false,
  icon,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick"> & {
  projectId: string;
  /** Job storyboard proyek ini sedang berjalan. */
  busy?: boolean;
  icon: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const spinning = pending || busy;

  return (
    <Button
      {...props}
      disabled={props.disabled || spinning}
      aria-busy={spinning || undefined}
      onClick={() =>
        startTransition(async () => {
          const result = await generateStoryboardAction(projectId);
          if (!result.ok) {
            toast.error("Gagal memulai", { description: result.error });
            return;
          }
          if (result.storageError) {
            toast.warning("Belum tersimpan ke komputer", { description: result.storageError });
          }
          router.refresh();
        })
      }
    >
      {spinning ? <Loader2Icon className="animate-spin" /> : icon}
      {children}
    </Button>
  );
}
