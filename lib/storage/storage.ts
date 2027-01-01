import { getSupabaseEnv } from "@/utils/env";
import type { ImageType } from "@/utils/helpers/image-file";
import { normalizeText } from "@/utils/helpers/normalize-text";
import { createAdminClient } from "@/utils/supabase/admin";

// Sin "use server": usa la service role de Supabase y no debe quedar expuesto como endpoint.

const STORAGE_ROOT_FOLDER = "nexum-content-hub";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** Carpeta de los ficheros que se suben antes de que exista el id (crear proyecto o usuario). */
export const PENDING_OWNER = "pending";

export type StorageFolder = "BANNERS" | "PRODUCTS" | "EVENTS" | "AWARDS" | "PROJECTS" | "MEDIA" | "USERS" | "LOCATIONS";

/** Dueño de los ficheros: `owner` es el id del proyecto o del usuario, o `PENDING_OWNER`. */
export type StorageScope = { folder: StorageFolder; owner: string };

function scopePrefix({ folder, owner }: StorageScope) {
  if (owner !== PENDING_OWNER && !UUID.test(owner)) {
    throw new Error("Identificador no valido.");
  }
  return `${STORAGE_ROOT_FOLDER}/${folder.toLowerCase()}/${owner.toLowerCase()}/`;
}

function storagePathFromPublicUrl(publicUrl: string) {
  const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_STORAGE_BUCKET_NAME } = getSupabaseEnv();

  try {
    const url = new URL(publicUrl);
    const publicPrefix = `/storage/v1/object/public/${SUPABASE_STORAGE_BUCKET_NAME}/`;
    if (url.origin !== new URL(NEXT_PUBLIC_SUPABASE_URL).origin || !url.pathname.startsWith(publicPrefix)) {
      return null;
    }

    return decodeURIComponent(url.pathname.slice(publicPrefix.length));
  } catch {
    return null;
  }
}

/** Borra el fichero solo si es hijo directo de la carpeta de alguno de los `scopes`; si no, no hace nada. */
export async function removeByPublicUrl(publicUrl: string, scopes: StorageScope[]) {
  const path = storagePathFromPublicUrl(publicUrl.trim());
  const isOwned = scopes.some((scope) => {
    const prefix = scopePrefix(scope);
    return path?.startsWith(prefix) && /^[^/\\]+$/.test(path.slice(prefix.length));
  });
  if (!path || !isOwned) {
    return false;
  }

  const { SUPABASE_STORAGE_BUCKET_NAME } = getSupabaseEnv();
  const { error } = await createAdminClient().storage.from(SUPABASE_STORAGE_BUCKET_NAME).remove([path]);
  if (error) {
    throw new Error(error.message);
  }
  return true;
}

export async function uploadImage(file: File, type: ImageType, scope: StorageScope, name: string) {
  const { SUPABASE_STORAGE_BUCKET_NAME } = getSupabaseEnv();
  const bucket = createAdminClient().storage.from(SUPABASE_STORAGE_BUCKET_NAME);
  const path = `${scopePrefix(scope)}${normalizeText(name) || "imagen"}-${Date.now()}.${type.extension}`;

  // supabase-js ignora `contentType` si recibe un File: publica el `type` del fichero, que declara el cliente.
  const body = file.slice(0, file.size, type.contentType);
  const { data, error } = await bucket.upload(path, body, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) {
    throw new Error(error.message);
  }
  return bucket.getPublicUrl(data.path).data.publicUrl;
}
