"use client";

import { useOptimistic, useTransition } from "react";
import { FlaskConicalIcon } from "lucide-react";

import { updateSimulationSettingsAction } from "@/app/actions/simulation";
import { Switch } from "@/components/ui/switch";
import type { SimulationSettings } from "@/lib/mock-data";

const OPTIONS: { key: keyof SimulationSettings; label: string }[] = [
  { key: "failJobs", label: "Simulasikan job gagal" },
  { key: "emptyWorkspace", label: "Tampilkan ruang kosong" },
];

/**
 * Kontrol khusus mode data tiruan untuk mencoba keadaan yang sulit dicapai
 * (job gagal, belum ada proyek). Dihapus saat backend asli tersedia.
 */
export function SimulationPanel({ settings }: { settings: SimulationSettings }) {
  const [optimistic, setOptimistic] = useOptimistic(settings);
  const [, startTransition] = useTransition();

  return (
    <div className="space-y-2 rounded-lg border border-dashed p-3">
      <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        <FlaskConicalIcon className="size-3" />
        Data tiruan
      </p>
      {OPTIONS.map(({ key, label }) => (
        <label key={key} className="flex cursor-pointer items-center justify-between gap-2 text-xs">
          {label}
          <Switch
            checked={optimistic[key]}
            onCheckedChange={(next) =>
              startTransition(async () => {
                setOptimistic({ ...optimistic, [key]: next });
                await updateSimulationSettingsAction({ [key]: next });
              })
            }
          />
        </label>
      ))}
    </div>
  );
}
