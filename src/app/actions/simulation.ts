"use server";

import { revalidatePath } from "next/cache";

import { updateSimulationSettings } from "@/lib/data/simulation";
import type { SimulationSettings } from "@/lib/mock-data";

/** Khusus mode data tiruan: ubah pengaturan simulasi lalu segarkan halaman. */
export async function updateSimulationSettingsAction(
  patch: Partial<SimulationSettings>,
): Promise<void> {
  await updateSimulationSettings(patch);
  revalidatePath("/");
}
