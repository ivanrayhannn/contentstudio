import "server-only";

import { mockSettings, type SimulationSettings } from "@/lib/mock-data";

/**
 * Pengaturan khusus mode data tiruan (panel "Data tiruan" di sidebar).
 * Modul ini dihapus bersama mock-data saat backend asli tersedia.
 */
export async function getSimulationSettings(): Promise<SimulationSettings> {
  return { ...mockSettings };
}

export async function updateSimulationSettings(
  patch: Partial<SimulationSettings>,
): Promise<SimulationSettings> {
  if (typeof patch.failJobs === "boolean") mockSettings.failJobs = patch.failJobs;
  if (typeof patch.emptyWorkspace === "boolean") mockSettings.emptyWorkspace = patch.emptyWorkspace;
  return { ...mockSettings };
}
