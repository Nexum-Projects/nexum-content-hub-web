"use server";

import { revalidatePath } from "next/cache";
import { isAxiosError } from "axios";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { MediaItem } from "./types";
import { assertCanWrite, formFile, removeImageQuietly, withImageUpload } from "@/lib/storage/with-image-upload";
import { MAX_SERVER_ACTION_IMAGE_BYTES } from "@/lib/upload-limits";
import { assertRasterImage } from "@/utils/helpers/image-file";
import { parseApiError } from "@/utils/helpers/parse-api-error";

type MediaType = MediaItem["type"];

function asString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function asBoolean(formData: FormData, key: string) {
  return formData.get(key) === "on";
}

function mediaErrorResponse<T>(error: unknown): Extract<Awaited<ActionResponse<T>>, { status: "error" }> {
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

export async function createMediaFromForm(projectId: string, formData: FormData): ActionResponse<MediaItem> {
  try {
    const type = asString(formData, "type") as MediaType | undefined;
    if (type !== "IMAGE" && type !== "VIDEO") {
      throw new Error("Selecciona un tipo de medio valido.");
    }

    const file = type === "IMAGE" ? formFile(formData, "imageFile") : undefined;
    const videoUrl = type === "VIDEO" ? asString(formData, "value") : undefined;
    if (type === "IMAGE" && !file) {
      throw new Error("Selecciona una imagen para subirla a la biblioteca.");
    }
    if (type === "VIDEO" && !videoUrl) {
      throw new Error("Ingresa la URL del video.");
    }

    const response = await withImageUpload(
      {
        file,
        folder: "MEDIA",
        owner: projectId,
        name: asString(formData, "name"),
        authorize: () => assertCanWrite(projectId, "MEDIA"),
        validate: (image) => assertRasterImage(image, MAX_SERVER_ACTION_IMAGE_BYTES),
      },
      (imageUrl) =>
        baseAxios.post<{ data: MediaItem }>(`/admin/projects/${projectId}/media`, {
          type,
          value: imageUrl ?? videoUrl,
          isPublic: asBoolean(formData, "isPublic"),
          isActive: true,
        }),
    );

    revalidatePath(`/dashboard/projects/${projectId}/media`);
    revalidatePath(`/dashboard/projects/${projectId}/media/order`);
    return { status: "success", data: response.data.data };
  } catch (error) {
    return mediaErrorResponse<MediaItem>(error);
  }
}

export async function publishMedia(projectId: string, mediaId: string): ActionResponse<MediaItem> {
  try {
    const response = await baseAxios.put<{ data: MediaItem }>(`/admin/projects/${projectId}/media/${mediaId}/publish`);
    revalidatePath(`/dashboard/projects/${projectId}/media`);
    return { status: "success", data: response.data.data };
  } catch (error) {
    return mediaErrorResponse<MediaItem>(error);
  }
}

export async function unpublishMedia(projectId: string, mediaId: string): ActionResponse<MediaItem> {
  try {
    const response = await baseAxios.put<{ data: MediaItem }>(`/admin/projects/${projectId}/media/${mediaId}/unpublish`);
    revalidatePath(`/dashboard/projects/${projectId}/media`);
    return { status: "success", data: response.data.data };
  } catch (error) {
    return mediaErrorResponse<MediaItem>(error);
  }
}

export async function deactivateMedia(projectId: string, mediaId: string): ActionResponse<MediaItem> {
  try {
    const response = await baseAxios.delete<{ data: MediaItem }>(`/admin/projects/${projectId}/media/${mediaId}`);
    const media = response.data.data;
    if (media.type === "IMAGE") {
      await removeImageQuietly(media.value, "MEDIA", projectId);
    }
    revalidatePath(`/dashboard/projects/${projectId}/media`);
    revalidatePath(`/dashboard/projects/${projectId}/media/order`);
    return { status: "success", data: media };
  } catch (error) {
    return mediaErrorResponse<MediaItem>(error);
  }
}
