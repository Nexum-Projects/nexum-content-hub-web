"use server";

import { revalidatePath } from "next/cache";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import { actionError } from "@/utils/helpers/action-error";

type ReorderItem = {
  id: string;
  sortOrder: number;
};

/** `section` es el segmento de la ruta del panel cuando no coincide con el recurso de la API. */
async function reorder(
  projectId: string,
  resource: string,
  items: ReorderItem[],
  section = resource,
): ActionResponse<null> {
  try {
    await baseAxios.put(`/admin/projects/${projectId}/${resource}/reorder`, { items });
  } catch (error) {
    return actionError(error);
  }

  revalidatePath(`/dashboard/projects/${projectId}/${section}`);
  revalidatePath(`/dashboard/projects/${projectId}/${section}/order`);
  return { status: "success", data: null };
}

export async function reorderProductCategories(projectId: string, items: ReorderItem[]): ActionResponse<null> {
  return reorder(projectId, "product-categories", items, "categories");
}

export async function reorderMenuProducts(projectId: string, items: ReorderItem[]): ActionResponse<null> {
  return reorder(projectId, "menu-products", items, "products");
}

export async function reorderEvents(projectId: string, items: ReorderItem[]): ActionResponse<null> {
  return reorder(projectId, "events", items);
}

export async function reorderAwards(projectId: string, items: ReorderItem[]): ActionResponse<null> {
  return reorder(projectId, "awards", items);
}

export async function reorderBanners(projectId: string, items: ReorderItem[]): ActionResponse<null> {
  return reorder(projectId, "banners", items);
}

export async function reorderMedia(projectId: string, items: ReorderItem[]): ActionResponse<null> {
  return reorder(projectId, "media", items);
}

export async function reorderActionButtons(projectId: string, items: ReorderItem[]): ActionResponse<null> {
  return reorder(projectId, "action-buttons", items);
}

export async function reorderLocations(projectId: string, items: ReorderItem[]): ActionResponse<null> {
  return reorder(projectId, "locations", items);
}
