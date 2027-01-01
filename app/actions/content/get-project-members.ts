"use server";


import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { DataResponse, ProjectMember } from "./types";
import { actionError } from "@/utils/helpers/action-error";

export default async function getProjectMembers(projectId: string): ActionResponse<ProjectMember[]> {
  try {
    const response = await baseAxios.get<DataResponse<ProjectMember>>(`/admin/projects/${projectId}/members`);

    return {
      status: "success",
      data: response.data.data ?? [],
    };
  } catch (error) {
    return actionError(error);
  }
}
