"use server";

import { unstable_rethrow } from "next/navigation";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { Award, Banner, DashboardData, DataResponse, EventItem, MenuProduct, Project } from "./types";
import { actionError } from "@/utils/helpers/action-error";

async function list<T>(url: string) {
  const response = await baseAxios.get<DataResponse<T>>(url, {
    params: { pagination: false },
  });

  return response.data.data ?? [];
}

/** Las listas pueden responder 403 según el plan y los permisos del miembro: se muestran vacías para que las demás sí carguen. */
async function listOrEmpty<T>(url: string) {
  try {
    return await list<T>(url);
  } catch (error) {
    unstable_rethrow(error);
    return [];
  }
}

export default async function getProjectContent(projectId: string): ActionResponse<DashboardData> {
  try {
    const [projectResponse, banners, products, events, awards] = await Promise.all([
      baseAxios.get<{ data: Project }>(`/admin/projects/${projectId}`),
      listOrEmpty<Banner>(`/admin/projects/${projectId}/banners`),
      listOrEmpty<MenuProduct>(`/admin/projects/${projectId}/menu-products`),
      listOrEmpty<EventItem>(`/admin/projects/${projectId}/events`),
      listOrEmpty<Award>(`/admin/projects/${projectId}/awards`),
    ]);

    return {
      status: "success",
      data: {
        projects: [projectResponse.data.data],
        selectedProject: projectResponse.data.data,
        banners,
        products,
        events,
        awards,
      },
    };
  } catch (error) {
    return actionError(error);
  }
}
