"use server";

import { revalidatePath } from "next/cache";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { MediaItem } from "./types";
import { assertCanWrite, formFile, removeImageQuietly, withImageUpload } from "@/lib/storage/with-image-upload";
import { MAX_SERVER_ACTION_IMAGE_BYTES } from "@/lib/upload-limits";
import { assertRasterImage } from "@/utils/helpers/image-file";
import { actionError } from "@/utils/helpers/action-error";
import { asBoolean, asString } from "@/utils/helpers/form-data";

type MediaType = MediaItem["type"];

export async function createMediaFromForm(projectId: string, formData: FormData): ActionResponse<MediaItem> {
  try {
    const type = asString(formData, "type") as MediaType | undefined;
    if (type !== "IMAGE" && type !== "VIDEO") {
      throw new Error("Selecciona un tipo de medio válido.");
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
    return actionError(error);
  }
}

export async function publishMedia(projectId: string, mediaId: string): ActionResponse<MediaItem> {
  try {
    const response = await baseAxios.put<{ data: MediaItem }>(`/admin/projects/${projectId}/media/${mediaId}/publish`);
    revalidatePath(`/dashboard/projects/${projectId}/media`);
    return { status: "success", data: response.data.data };
  } catch (error) {
    return actionError(error);
  }
}

export async function unpublishMedia(projectId: string, mediaId: string): ActionResponse<MediaItem> {
  try {
    const response = await baseAxios.put<{ data: MediaItem }>(`/admin/projects/${projectId}/media/${mediaId}/unpublish`);
    revalidatePath(`/dashboard/projects/${projectId}/media`);
    return { status: "success", data: response.data.data };
  } catch (error) {
    return actionError(error);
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
    return actionError(error);
  }
}
