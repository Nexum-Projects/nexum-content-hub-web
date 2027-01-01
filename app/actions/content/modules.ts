"use server";

import { revalidatePath } from "next/cache";
import { isAxiosError } from "axios";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { ProjectModule, ProjectModuleStatus } from "@/lib/project-modules";
import { parseApiError } from "@/utils/helpers/parse-api-error";

function moduleError<T>(error: unknown): Extract<Awaited<ActionResponse<T>>, { status: "error" }> {
  const response = isAxiosError(error) ? error.response : undefined;
  const { title, description } = parseApiError(response ? response.data : error);
  return { status: "error", errors: [{ title, message: description, statusCode: response?.status }] };
}

export async function getProjectModules(projectId: string): ActionResponse<ProjectModuleStatus[]> {
  try {
    const response = await baseAxios.get<{ data?: ProjectModuleStatus[] }>(`/admin/projects/${projectId}/modules`);
    return { status: "success", data: response.data.data ?? [] };
  } catch (error) {
    return moduleError<ProjectModuleStatus[]>(error);
  }
}

export async function setProjectModule(projectId: string, module: ProjectModule, enabled: boolean): ActionResponse<null> {
  try {
    await baseAxios.put(`/admin/projects/${projectId}/modules/${module}`, { enabled });
    revalidatePath(`/dashboard/projects/${projectId}/modules`);
    return { status: "success", data: null };
  } catch (error) {
    return moduleError<null>(error);
  }
}
