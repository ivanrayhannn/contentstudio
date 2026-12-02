"use server";

import { revalidatePath } from "next/cache";

import { createProject, renameProject } from "@/lib/data/projects";
import {
  type NewProjectErrors,
  validateNewProject,
  validateProjectTitle,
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
