"use server";


import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import { actionError } from "@/utils/helpers/action-error";

export type ProjectDashboardSummary = {
  banners: number;
  products: number;
  events: number;
  awards: number;
};

export default async function getProjectDashboardSummary(projectId: string): ActionResponse<ProjectDashboardSummary> {
  try {
    const response = await baseAxios.get<{ data: ProjectDashboardSummary }>(
      `/admin/projects/${projectId}/dashboard/summary`,
    );

    return { status: "success", data: response.data.data };
  } catch (error) {
    return actionError(error);
  }
}
