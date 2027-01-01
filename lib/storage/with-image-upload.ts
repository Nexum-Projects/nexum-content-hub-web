import { isAxiosError } from "axios";

import baseAxios from "@/app/actions/baseAxios";
import { canWrite, type CmsResource, type ResourcePermissions } from "@/lib/cms-resources";
import { assertRasterImage, type ImageType } from "@/utils/helpers/image-file";

import { PENDING_OWNER, removeByPublicUrl, uploadImage, type StorageFolder, type StorageScope } from "./storage";

export const MAX_RASTER_BYTES = 5 * 1024 * 1024;

export function formFile(formData: FormData, key: string) {
  const file = formData.get(key);
  return file instanceof File && file.name && file.size > 0 ? file : undefined;
}

/** Los permisos los responde la API: la cookie de sesión no se verifica en el CMS. */
export async function assertCanWrite(projectId: string, resource: CmsResource) {
  const response = await baseAxios.get<{ data?: ResourcePermissions }>(
    `/admin/projects/${encodeURIComponent(projectId)}/me/permissions`,
  );
  if (!canWrite(response.data.data ?? {}, resource)) {
    throw new Error("No tienes permiso sobre esta sección. Pide acceso al propietario del proyecto.");
  }
}

/** `/admin/resources` exige SUPER_ADMIN en la API; con otro rol responde 403. */
export async function assertSuperAdmin() {
  await baseAxios.get("/admin/resources");
}

/** Proyectos y usuarios guardan en `pending` lo que se sube al crearlos, cuando aún no hay id. */
function removableScopes(folder: StorageFolder, owner: string): StorageScope[] {
  const scopes = [{ folder, owner }];
  return folder === "PROJECTS" || folder === "USERS" ? [...scopes, { folder, owner: PENDING_OWNER }] : scopes;
}

/** El contenido ya está guardado cuando se llama: un fallo al borrar deja un huérfano, no rompe la acción. */
export async function removeImageQuietly(url: string | null | undefined, folder: StorageFolder, owner: string) {
  if (!url) {
    return;
  }
  try {
    await removeByPublicUrl(url, removableScopes(folder, owner));
  } catch (error) {
    console.warn("No se pudo eliminar el archivo de Supabase Storage.", error);
  }
}

/** Si la escritura falla sin respuesta o con un 5xx, no se sabe si la API guardó la URL: se conserva el fichero. */
function mayHaveBeenSaved(error: unknown) {
  return isAxiosError(error) && error.config?.method !== "get" && (!error.response || error.response.status >= 500);
}

type ImageUpload = {
  file?: File;
  folder: StorageFolder;
  owner: string;
  name?: string;
  previousUrl?: string;
  /** Debe fallar si el usuario no puede escribir; se llama antes de publicar el fichero. */
  authorize: () => Promise<void>;
  validate?: (file: File) => Promise<ImageType>;
};

/**
 * Publica la imagen y guarda el contenido con su URL, en este orden: permiso, validación, subida, `save`.
 * Si `save` falla borra lo subido; si termina bien borra la imagen anterior. Sin fichero solo ejecuta `save`.
 */
export async function withImageUpload<T>(
  { file, folder, owner, name, previousUrl, authorize, validate = (f) => assertRasterImage(f, MAX_RASTER_BYTES) }: ImageUpload,
  save: (uploadedUrl: string | undefined) => Promise<T>,
): Promise<T> {
  if (!file) {
    return save(undefined);
  }

  await authorize();
  const type = await validate(file);
  const url = await uploadImage(file, type, { folder, owner }, name ?? file.name.replace(/\.[^.]+$/, ""));

  let result: T;
  try {
    result = await save(url);
  } catch (error) {
    if (!mayHaveBeenSaved(error)) {
      await removeImageQuietly(url, folder, owner);
    }
    throw error;
  }

  await removeImageQuietly(previousUrl, folder, owner);
  return result;
}
