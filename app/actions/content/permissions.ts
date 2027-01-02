"use server";

import { revalidatePath } from "next/cache";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { ResourcePermissions } from "@/lib/cms-resources";
import { actionError } from "@/utils/helpers/action-error";

/** Permisos efectivos del usuario en el proyecto; owner y super admin reciben el plan completo en `WRITE`. */
export async function getMyPermissions(projectId: string): ActionResponse<ResourcePermissions> {
  try {
    const response = await baseAxios.get<{ data: ResourcePermissions }>(`/admin/projects/${projectId}/me/permissions`);
    return { status: "success", data: response.data.data ?? {} };
  } catch (error) {
    return actionError(error);
  }
}

export async function getMemberPermissions(projectId: string, memberId: string): ActionResponse<ResourcePermissions> {
  try {
    const response = await baseAxios.get<{ data: ResourcePermissions }>(
      `/admin/projects/${projectId}/members/${memberId}/permissions`,
    );
    return { status: "success", data: response.data.data ?? {} };
  } catch (error) {
    return actionError(error);
  }
}

/** Reemplaza todos los permisos del miembro (los recursos ausentes quedan sin acceso). */
export async function replaceMemberPermissions(
  projectId: string,
  memberId: string,
  permissions: ResourcePermissions,
): ActionResponse<null> {
  try {
    await baseAxios.put(`/admin/projects/${projectId}/members/${memberId}/permissions`, { permissions });
    revalidatePath(`/dashboard/projects/${projectId}/members/${memberId}`);
    revalidatePath(`/dashboard/projects/${projectId}/members/${memberId}/edit`);
    return { status: "success", data: null };
  } catch (error) {
    return actionError(error);
  }
}
