"use server";

import { revalidatePath } from "next/cache";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { Plan, PlanPayload } from "./types";
import type { CmsResource } from "@/lib/cms-resources";
import { actionError } from "@/utils/helpers/action-error";

const PLANS_PATH = "/dashboard/admin/plans";

/** Planes activos (solo SUPER_ADMIN). */
export async function getPlans(): ActionResponse<Plan[]> {
  try {
    const response = await baseAxios.get<{ data?: Plan[] }>("/admin/plans");
    return { status: "success", data: response.data.data ?? [] };
  } catch (error) {
    return actionError(error);
  }
}

export async function getPlan(planId: string): ActionResponse<Plan> {
  try {
    const response = await baseAxios.get<{ data: Plan }>(`/admin/plans/${planId}`);
    return { status: "success", data: response.data.data };
  } catch (error) {
    return actionError(error);
  }
}

/** Catálogo de recursos que un plan puede habilitar. */
export async function getCmsResources(): ActionResponse<CmsResource[]> {
  try {
    const response = await baseAxios.get<{ data?: CmsResource[] }>("/admin/resources");
    return { status: "success", data: response.data.data ?? [] };
  } catch (error) {
    return actionError(error);
  }
}

export async function createPlan(payload: PlanPayload): ActionResponse<null> {
  try {
    await baseAxios.post("/admin/plans", payload);
    revalidatePath(PLANS_PATH);
    return { status: "success", data: null };
  } catch (error) {
    return actionError(error);
  }
}

export async function updatePlan(planId: string, payload: PlanPayload): ActionResponse<null> {
  try {
    await baseAxios.put(`/admin/plans/${planId}`, payload);
    revalidatePath(PLANS_PATH);
    revalidatePath(`${PLANS_PATH}/${planId}/edit`);
    return { status: "success", data: null };
  } catch (error) {
    return actionError(error);
  }
}

/** Borrado lógico; el API responde 409 si un proyecto activo usa el plan. */
export async function deletePlan(planId: string): ActionResponse<null> {
  try {
    await baseAxios.delete(`/admin/plans/${planId}`);
    revalidatePath(PLANS_PATH);
    return { status: "success", data: null };
  } catch (error) {
    return actionError(error);
  }
}
