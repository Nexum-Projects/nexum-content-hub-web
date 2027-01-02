"use server";


import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { Project } from "./types";
import { actionError } from "@/utils/helpers/action-error";

export type ProjectSummary = Pick<Project, "id" | "name"> & {
  avatarUrl?: string | null;
  avatar_url?: string | null;
};

export default async function getProjectSummary(projectId: string): ActionResponse<ProjectSummary> {
  try {
    const response = await baseAxios.get<{ data: Project }>(`/admin/projects/${projectId}`);

    const p = response.data.data;
    return {
      status: "success",
      data: {
        id: p.id,
        name: p.name,
        avatarUrl: p.avatarUrl,
        avatar_url: p.avatar_url,
      },
    };
  } catch (error) {
    return actionError(error);
  }
}
