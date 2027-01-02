"use server";

import { revalidatePath } from "next/cache";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import { actionError } from "@/utils/helpers/action-error";

export async function verifyUserEmail(userId: string): ActionResponse<null> {
  try {
    await baseAxios.post(`/admin/users/${userId}/verify-email`);
    revalidatePath("/dashboard/admin/users");
    revalidatePath(`/dashboard/admin/users/${userId}`);

    return { status: "success", data: null };
  } catch (error) {
    return actionError(error);
  }
}
