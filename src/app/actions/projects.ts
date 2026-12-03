"use server";

import { revalidatePath } from "next/cache";

import { createProject, renameProject, updateProjectStyle } from "@/lib/data/projects";
import {
  type NewProjectErrors,
  validateNewProject,
  validateProjectTitle,
  validateStoryStyle,
  type StoryStyleInput,
} from "@/lib/validation/project";

export type CreateProjectState =
  | { status: "idle" }
  | { status: "error"; errors: NewProjectErrors }
  | { status: "success"; projectId: string; title: string };

export async function createProjectAction(
  _prev: CreateProjectState,
  formData: FormData,
): Promise<CreateProjectState> {
  const input = {
    title: String(formData.get("title") ?? ""),
    idea: String(formData.get("idea") ?? ""),
    tone: String(formData.get("tone") ?? ""),
    targetDuration: Number(formData.get("targetDuration")),
  };

  const errors = validateNewProject(input);
  if (Object.keys(errors).length > 0) return { status: "error", errors };

  const project = await createProject(input);
  revalidatePath("/");
  return { status: "success", projectId: project.id, title: project.title };
}

export type RenameProjectState =
  | { status: "idle" }
  | { status: "error"; error: string }
  | { status: "success"; title: string };

export async function renameProjectAction(
  _prev: RenameProjectState,
  formData: FormData,
): Promise<RenameProjectState> {
  const projectId = String(formData.get("projectId") ?? "");
  const title = String(formData.get("title") ?? "");

  const error = validateProjectTitle(title);
  if (error) return { status: "error", error };

  const project = await renameProject(projectId, title);
  if (!project) return { status: "error", error: "Proyek tidak ditemukan." };

  revalidatePath("/");
  return { status: "success", title: project.title };
}

export type UpdateStyleResult = { ok: true } | { ok: false; error: string };

/** Dipanggil langsung dari pemilih gaya & durasi di detail proyek (simpan otomatis). */
export async function updateProjectStyleAction(
  projectId: string,
  style: StoryStyleInput,
): Promise<UpdateStyleResult> {
  const errors = validateStoryStyle(style);
  const first = errors.tone ?? errors.targetDuration;
  if (first) return { ok: false, error: first };

  try {
    const project = await updateProjectStyle(projectId, style);
    if (!project) return { ok: false, error: "Proyek tidak ditemukan." };
  } catch (error) {
    // Mis. berkas database terkunci — kembalikan pesan, jangan lempar ke klien,
    // supaya pilihan di UI bisa dikembalikan ke nilai sebelumnya.
    console.error("Gagal menyimpan gaya proyek", error);
    return { ok: false, error: "Database sedang tidak bisa ditulis. Coba lagi sebentar lagi." };
  }

  revalidatePath("/");
  return { ok: true };
}
