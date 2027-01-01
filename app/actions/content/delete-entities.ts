"use server";

import { revalidatePath } from "next/cache";
import { isAxiosError } from "axios";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import { removeImageQuietly } from "@/lib/storage/with-image-upload";
import { parseApiError } from "@/utils/helpers/parse-api-error";

type StorageBackedResource = {
  imageUrl?: string | null;
  avatarUrl?: string | null;
  avatar_url?: string | null;
};

export async function deleteBanner(projectId: string, bannerId: string): ActionResponse<null> {
  try {
    const response = await baseAxios.delete<{ data?: StorageBackedResource }>(`/admin/projects/${projectId}/banners/${bannerId}`);
    await removeImageQuietly(response.data.data?.imageUrl, "BANNERS", projectId);
    revalidatePath(`/dashboard/projects/${projectId}/banners`);
    return { status: "success", data: null };
  } catch (error) {
    return errorDeleteResponse(error);
  }
}

export async function deleteProductCategory(projectId: string, categoryId: string): ActionResponse<null> {
  try {
    const response = await baseAxios.delete<{ data?: StorageBackedResource }>(
      `/admin/projects/${projectId}/product-categories/${categoryId}`,
    );
    await removeImageQuietly(response.data.data?.imageUrl, "PRODUCTS", projectId);
    revalidatePath(`/dashboard/projects/${projectId}/categories`);
    revalidatePath(`/dashboard/projects/${projectId}/products`);
    return { status: "success", data: null };
  } catch (error) {
    return errorDeleteResponse(error);
  }
}

export async function deleteMenuProduct(projectId: string, productId: string): ActionResponse<null> {
  try {
    const response = await baseAxios.delete<{ data?: StorageBackedResource }>(`/admin/projects/${projectId}/menu-products/${productId}`);
    await removeImageQuietly(response.data.data?.imageUrl, "PRODUCTS", projectId);
    revalidatePath(`/dashboard/projects/${projectId}/products`);
    return { status: "success", data: null };
  } catch (error) {
    return errorDeleteResponse(error);
  }
}

export async function deleteEvent(projectId: string, eventId: string): ActionResponse<null> {
  try {
    const response = await baseAxios.delete<{ data?: StorageBackedResource }>(`/admin/projects/${projectId}/events/${eventId}`);
    await removeImageQuietly(response.data.data?.imageUrl, "EVENTS", projectId);
    revalidatePath(`/dashboard/projects/${projectId}/events`);
    return { status: "success", data: null };
  } catch (error) {
    return errorDeleteResponse(error);
  }
}

export async function deleteAward(projectId: string, awardId: string): ActionResponse<null> {
  try {
    const response = await baseAxios.delete<{ data?: StorageBackedResource }>(`/admin/projects/${projectId}/awards/${awardId}`);
    await removeImageQuietly(response.data.data?.imageUrl, "AWARDS", projectId);
    revalidatePath(`/dashboard/projects/${projectId}/awards`);
    return { status: "success", data: null };
  } catch (error) {
    return errorDeleteResponse(error);
  }
}

export async function deleteUser(userId: string): ActionResponse<null> {
  try {
    const response = await baseAxios.delete<{ data?: StorageBackedResource }>(`/admin/users/${userId}`);
    const user = response.data.data;
    await removeImageQuietly(user?.avatarUrl ?? user?.avatar_url, "USERS", userId);
    revalidatePath("/dashboard/admin/users");
    revalidatePath(`/dashboard/admin/users/${userId}`);
    return { status: "success", data: null };
  } catch (error) {
    return errorDeleteResponse(error);
  }
}

export async function deleteProjectMember(projectId: string, memberId: string): ActionResponse<null> {
  try {
    await baseAxios.delete(`/admin/projects/${projectId}/members/${memberId}`);
    revalidatePath(`/dashboard/projects/${projectId}/members`);
    revalidatePath(`/dashboard/projects/${projectId}/members/${memberId}`);
    return { status: "success", data: null };
  } catch (error) {
    return errorDeleteResponse(error);
  }
}

function errorDeleteResponse(error: unknown): Extract<Awaited<ActionResponse<null>>, { status: "error" }> {
  if (isAxiosError(error) && error.response) {
    const humanizedError = parseApiError(error.response.data);
    return {
      status: "error",
      errors: [
        {
          title: humanizedError.title,
          message: humanizedError.description,
          statusCode: error.response.status,
        },
      ],
    };
  }

  const humanizedError = parseApiError(error);
  return {
    status: "error",
    errors: [{ title: humanizedError.title, message: humanizedError.description }],
  };
}
