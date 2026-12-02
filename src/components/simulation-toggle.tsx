"use client";

import { useOptimistic, useTransition } from "react";
import { FlaskConicalIcon } from "lucide-react";

import { setSimulateFailuresAction } from "@/app/actions/storyline";
import { Switch } from "@/components/ui/switch";

/**
 * Kontrol khusus mode data tiruan: membuat job AI berikutnya gagal agar
 * alur error & Coba Lagi bisa dicoba. Dihapus saat backend asli tersedia.
 */
export function SimulationToggle({ failJobs }: { failJobs: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(failJobs);
  const [, startTransition] = useTransition();

  return (
    <div className="space-y-2 rounded-lg border border-dashed p-3">
      <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        <FlaskConicalIcon className="size-3" />
        Data tiruan
      </p>
      <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
        Simulasikan job gagal
        <Switch
          checked={optimistic}
          onCheckedChange={(next) =>
            startTransition(async () => {
              setOptimistic(next);
              await setSimulateFailuresAction(next);
            })
          }
        />
      </label>
    </div>
  );
}
