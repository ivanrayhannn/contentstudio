"use server";

import { revalidatePath } from "next/cache";

import { createProject } from "@/lib/data/projects";
import { type NewProjectErrors, validateNewProject } from "@/lib/validation/project";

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
