"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAxiosError } from "axios";

import getSession from "../auth/getSession";
import baseAxios from "../baseAxios";
import { ADMIN_PROJECTS_PATH, adminProjectDetailPath } from "./admin-projects-api";
import type { ActionResponse } from "../types";
import type { ProjectMemberRole, User } from "./types";
import type { CmsResource } from "@/lib/cms-resources";
import { guatemalaLocalInputToUtcIso } from "@/lib/datetime-guatemala";
import {
  DEFAULT_MENU_PRODUCT_TYPE,
  isMenuProductType,
  isProductMeasurementUnit,
} from "@/lib/menu-product-type";
import { PENDING_OWNER } from "@/lib/storage/storage";
import {
  assertCanWrite,
  assertSuperAdmin,
  formFile,
  removeImageQuietly,
  withImageUpload,
} from "@/lib/storage/with-image-upload";
import { assertSvgImage } from "@/utils/helpers/image-file";
import { parseApiError } from "@/utils/helpers/parse-api-error";

function asString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function asBoolean(formData: FormData, key: string) {
  return formData.get(key) === "on";
}

function asBooleanWithDefault(formData: FormData, key: string, defaultValue: boolean) {
  return formData.has(key) ? asBoolean(formData, key) : defaultValue;
}

function asNumber(formData: FormData, key: string) {
  const value = asString(formData, key);
  if (!value) {
    return undefined;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function asPriceCents(formData: FormData, key: string) {
  const value = asNumber(formData, key);
  return typeof value === "number" ? Math.round(value * 100) : undefined;
}

function asEventLocation(formData: FormData) {
  const latitude = asNumber(formData, "locationLatitude");
  const longitude = asNumber(formData, "locationLongitude");
  const fullAddress = asString(formData, "locationFullAddress");

  if (typeof latitude !== "number" || typeof longitude !== "number" || !fullAddress) {
    return undefined;
  }

  return {
    latitude,
    longitude,
    fullAddress,
  };
}

/** Fecha/hora introducida en el panel como civil en America/Guatemala → ISO UTC para el API. */
function asOffsetDateTime(formData: FormData, key: string) {
  const value = asString(formData, key);
  if (!value) {
    return undefined;
  }

  return guatemalaLocalInputToUtcIso(value);
}

const CONTENT_IMAGES = {
  banner: { folder: "BANNERS", resource: "BANNERS" },
  product: { folder: "PRODUCTS", resource: "MENU_PRODUCTS" },
  event: { folder: "EVENTS", resource: "EVENTS" },
  award: { folder: "AWARDS", resource: "AWARDS" },
} as const satisfies Record<string, { folder: string; resource: CmsResource }>;

/** `save` recibe la URL de la imagen nueva o, si no se envió fichero, la que ya tenía el contenido. */
function withContentImage<T>(
  kind: keyof typeof CONTENT_IMAGES,
  projectId: string,
  formData: FormData,
  save: (imageUrl: string | undefined) => Promise<T>,
) {
  const { folder, resource } = CONTENT_IMAGES[kind];
  return withImageUpload(
    {
      file: formFile(formData, "imageFile"),
      folder,
      owner: projectId,
      name: asString(formData, "title") ?? asString(formData, "name"),
      previousUrl: asString(formData, "previousImageUrl"),
      authorize: () => assertCanWrite(projectId, resource),
    },
    (uploadedUrl) => save(uploadedUrl ?? asString(formData, "imageUrl")),
  );
}

const MAX_PROJECT_SVG_BYTES = 2 * 1024 * 1024;

function withProjectImages<T>(
  owner: string,
  formData: FormData,
  save: (urls: { logoUrl?: string; avatarUrl?: string }) => Promise<T>,
) {
  const name = asString(formData, "name");
  const previousLogoUrl = asString(formData, "existingLogoUrl");
  const previousIconUrl = asString(formData, "existingAvatarUrl");

  return withImageUpload(
    {
      file: formFile(formData, "logoFile"),
      folder: "PROJECTS",
      owner,
      name,
      previousUrl: previousLogoUrl,
      authorize: assertSuperAdmin,
    },
    (logoUrl) =>
      withImageUpload(
        {
          file: formFile(formData, "iconFile"),
          folder: "PROJECTS",
          owner,
          name: `${name ?? "icon"}-icon`,
          previousUrl: previousIconUrl,
          authorize: assertSuperAdmin,
          validate: (file) => assertSvgImage(file, MAX_PROJECT_SVG_BYTES),
        },
        (iconUrl) => save({ logoUrl: logoUrl ?? previousLogoUrl, avatarUrl: iconUrl ?? previousIconUrl }),
      ),
  );
}

function withUserAvatar<T>(owner: string, formData: FormData, save: (avatarUrl: string | undefined) => Promise<T>) {
  const previousUrl = asString(formData, "existingAvatarUrl");
  return withImageUpload(
    {
      file: formFile(formData, "avatarFile"),
      folder: "USERS",
      owner,
      name: asString(formData, "name"),
      previousUrl,
      authorize: assertSuperAdmin,
    },
    (uploadedUrl) => save(uploadedUrl ?? previousUrl),
  );
}

async function nextSortOrder(projectId: string, resource: "banners" | "menu-products" | "events" | "awards") {
  const response = await baseAxios.get<{ data?: Array<{ sortOrder?: number | null }> }>(`/admin/projects/${projectId}/${resource}`, {
    params: {
      order: "ASC",
      orderBy: "sortOrder",
      pagination: false,
    },
  });
  const items = response.data.data ?? [];
  const maxSortOrder = items.reduce((max, item) => {
    const value = typeof item.sortOrder === "number" ? item.sortOrder : -1;
    return Math.max(max, value);
  }, -1);

  return maxSortOrder + 1;
}

async function bannerPayload(projectId: string, formData: FormData, imageUrl: string | undefined) {
  const buttonLabel = asString(formData, "buttonLabel");
  const buttonUrl = asString(formData, "buttonUrl");
  const buttonsJson = asString(formData, "buttonsJson");
  let buttons: Array<Record<string, unknown>> = [];

  if (buttonsJson) {
    try {
      const parsed = JSON.parse(buttonsJson);
      if (Array.isArray(parsed)) {
        buttons = parsed;
      }
    } catch {
      buttons = [];
    }
  } else if (buttonLabel && buttonUrl) {
    buttons = [
      {
        label: buttonLabel,
        url: buttonUrl,
        variant: asString(formData, "buttonVariant") ?? "PRIMARY",
        target: asString(formData, "buttonTarget") ?? "_self",
        isActive: true,
        sortOrder: 0,
      },
    ];
  }

  return {
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    imageUrl,
    isActive: true,
    isPublished: asBoolean(formData, "isPublished"),
    sortOrder: asNumber(formData, "sortOrder") ?? await nextSortOrder(projectId, "banners"),
    buttons,
  };
}

export async function createProject(formData: FormData) {
  const session = await getSession();
  if (session?.platformRole !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  await withProjectImages(PENDING_OWNER, formData, (images) =>
    baseAxios.post(ADMIN_PROJECTS_PATH, {
      name: asString(formData, "name"),
      domain: asString(formData, "domain"),
      planId: asString(formData, "planId"),
      ...images,
      isActive: true,
    }),
  );

  revalidatePath("/dashboard");
  redirect("/dashboard");
}

/**
 * Persiste cambios de configuración del proyecto. Llama a
 * {@code ProjectController#update}: {@code PUT /api/admin/projects/{id}}.
 * No redirige: el cliente debe navegar o recargar tras éxito para reflejar datos.
 */
export async function updateProject(projectId: string, formData: FormData) {
  const session = await getSession();
  if (session?.platformRole !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  await withProjectImages(projectId, formData, (images) =>
    baseAxios.put(adminProjectDetailPath(projectId), {
      name: asString(formData, "name"),
      domain: asString(formData, "domain"),
      planId: asString(formData, "planId"),
      ...images,
      isActive: true,
    }),
  );

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/projects/${projectId}`);
  revalidatePath(`/dashboard/projects/${projectId}/settings`);
}

export async function createBannerFromForm(projectId: string, formData: FormData): ActionResponse<null> {
  try {
    await withContentImage("banner", projectId, formData, async (imageUrl) =>
      baseAxios.post(`/admin/projects/${projectId}/banners`, await bannerPayload(projectId, formData, imageUrl)),
    );
    revalidatePath(`/dashboard/projects/${projectId}/banners`);

    return {
      status: "success",
      data: null,
    };
  } catch (error) {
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
}

async function productPayload(projectId: string, formData: FormData, imageUrl: string | undefined) {
  const priceCents = asPriceCents(formData, "price");
  const typeRaw = asString(formData, "type");
  const type = isMenuProductType(typeRaw) ? typeRaw : DEFAULT_MENU_PRODUCT_TYPE;
  const categoryId = asString(formData, "categoryId");
  const measurementValue = asNumber(formData, "measurementValue");
  const measurementUnitRaw = asString(formData, "measurementUnit");
  const measurementUnit = isProductMeasurementUnit(measurementUnitRaw) ? measurementUnitRaw : undefined;

  const name = asString(formData, "name");
  if (!name) {
    throw new Error("El nombre del producto es requerido.");
  }

  return {
    name,
    description: asString(formData, "description"),
    ...(imageUrl ? { imageUrl } : {}),
    type,
    ...(categoryId ? { categoryId } : {}),
    ...(typeof measurementValue === "number" ? { measurementValue } : {}),
    ...(measurementUnit ? { measurementUnit } : {}),
    ...(typeof priceCents === "number" ? { priceCents } : {}),
    isAvailable: true,
    isActive: true,
    isPublished: asBoolean(formData, "isPublished"),
    isFeatured: asBoolean(formData, "isFeatured"),
  };
}

export async function createProductFromForm(projectId: string, formData: FormData): ActionResponse<null> {
  try {
    await withContentImage("product", projectId, formData, async (imageUrl) =>
      baseAxios.post(`/admin/projects/${projectId}/menu-products`, await productPayload(projectId, formData, imageUrl)),
    );
    revalidatePath(`/dashboard/projects/${projectId}/products`);

    return {
      status: "success",
      data: null,
    };
  } catch (error) {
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
}

async function eventPayload(projectId: string, formData: FormData, imageUrl: string | undefined) {
  const priceCents = asPriceCents(formData, "price");
  const capacity = asNumber(formData, "capacity");
  const location = asEventLocation(formData);

  return {
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    imageUrl,
    startDate: asOffsetDateTime(formData, "startDate"),
    endDate: asOffsetDateTime(formData, "endDate"),
    ...(location ? { location } : {}),
    ...(typeof capacity === "number" ? { capacity } : {}),
    ...(typeof priceCents === "number" ? { priceCents } : {}),
    status: asString(formData, "status") ?? "ACTIVE",
    isActive: true,
    isPublished: asBoolean(formData, "isPublished"),
    isFeatured: asBoolean(formData, "isFeatured"),
    sortOrder: asNumber(formData, "sortOrder") ?? await nextSortOrder(projectId, "events"),
  };
}

export async function createEventFromForm(projectId: string, formData: FormData): ActionResponse<null> {
  try {
    await withContentImage("event", projectId, formData, async (imageUrl) =>
      baseAxios.post(`/admin/projects/${projectId}/events`, await eventPayload(projectId, formData, imageUrl)),
    );
    revalidatePath(`/dashboard/projects/${projectId}/events`);

    return {
      status: "success",
      data: null,
    };
  } catch (error) {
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
}

async function awardPayload(projectId: string, formData: FormData, imageUrl: string | undefined) {
  return {
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    imageUrl,
    sourceName: asString(formData, "sourceName"),
    sourceUrl: asString(formData, "sourceUrl"),
    awardedAt: asOffsetDateTime(formData, "awardedAt"),
    isActive: true,
    isPublished: asBoolean(formData, "isPublished"),
    isFeatured: asBoolean(formData, "isFeatured"),
    sortOrder: asNumber(formData, "sortOrder") ?? await nextSortOrder(projectId, "awards"),
  };
}

export async function createAwardFromForm(projectId: string, formData: FormData): ActionResponse<null> {
  try {
    await withContentImage("award", projectId, formData, async (imageUrl) =>
      baseAxios.post(`/admin/projects/${projectId}/awards`, await awardPayload(projectId, formData, imageUrl)),
    );
    revalidatePath(`/dashboard/projects/${projectId}/awards`);

    return {
      status: "success",
      data: null,
    };
  } catch (error) {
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
}

function mutationError(error: unknown): Awaited<ActionResponse<null>> {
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

async function bannerUpdatePayload(projectId: string, formData: FormData, imageUrl: string | undefined) {
  return {
    ...(await bannerPayload(projectId, formData, imageUrl)),
    isActive: asBooleanWithDefault(formData, "isActive", true),
    sortOrder: asNumber(formData, "sortOrder") ?? 0,
  };
}

async function productUpdatePayload(formData: FormData, imageUrl: string | undefined) {
  const priceCents = asPriceCents(formData, "price");
  const typeRaw = asString(formData, "type");
  const type = isMenuProductType(typeRaw) ? typeRaw : DEFAULT_MENU_PRODUCT_TYPE;
  const categoryId = asString(formData, "categoryId");
  const measurementValue = asNumber(formData, "measurementValue");
  const measurementUnitRaw = asString(formData, "measurementUnit");
  const measurementUnit = isProductMeasurementUnit(measurementUnitRaw) ? measurementUnitRaw : undefined;

  return {
    name: asString(formData, "name"),
    description: asString(formData, "description"),
    imageUrl: asBoolean(formData, "removeImage") && !formFile(formData, "imageFile") ? null : (imageUrl ?? null),
    type,
    categoryId: categoryId ?? null,
    measurementValue: typeof measurementValue === "number" ? measurementValue : null,
    measurementUnit: measurementUnit ?? null,
    priceCents: typeof priceCents === "number" ? priceCents : null,
    isAvailable: asBooleanWithDefault(formData, "isAvailable", true),
    isActive: asBooleanWithDefault(formData, "isActive", true),
    isPublished: asBoolean(formData, "isPublished"),
    isFeatured: asBoolean(formData, "isFeatured"),
    sortOrder: asNumber(formData, "sortOrder") ?? 0,
  };
}

async function eventUpdatePayload(formData: FormData, imageUrl: string | undefined) {
  const capacity = asNumber(formData, "capacity");
  const priceCents = asPriceCents(formData, "price");
  const location = asEventLocation(formData);

  return {
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    imageUrl,
    startDate: asOffsetDateTime(formData, "startDate"),
    endDate: asOffsetDateTime(formData, "endDate") ?? null,
    location: formData.get("removeLocation") === "on" ? null : location,
    capacity: typeof capacity === "number" ? capacity : null,
    priceCents: typeof priceCents === "number" ? priceCents : null,
    status: asString(formData, "status") ?? "ACTIVE",
    isActive: asBooleanWithDefault(formData, "isActive", true),
    isPublished: asBoolean(formData, "isPublished"),
    isFeatured: asBoolean(formData, "isFeatured"),
    sortOrder: asNumber(formData, "sortOrder") ?? 0,
  };
}

async function awardUpdatePayload(formData: FormData, imageUrl: string | undefined) {
  return {
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    imageUrl,
    sourceName: asString(formData, "sourceName") ?? null,
    sourceUrl: asString(formData, "sourceUrl") ?? null,
    awardedAt: asOffsetDateTime(formData, "awardedAt") ?? null,
    isActive: asBooleanWithDefault(formData, "isActive", true),
    isPublished: asBoolean(formData, "isPublished"),
    isFeatured: asBoolean(formData, "isFeatured"),
    sortOrder: asNumber(formData, "sortOrder") ?? 0,
  };
}

export async function updateBannerFromForm(projectId: string, bannerId: string, formData: FormData): ActionResponse<null> {
  try {
    await withContentImage("banner", projectId, formData, async (imageUrl) =>
      baseAxios.put(`/admin/projects/${projectId}/banners/${bannerId}`, await bannerUpdatePayload(projectId, formData, imageUrl)),
    );
    revalidatePath(`/dashboard/projects/${projectId}/banners`);
    revalidatePath(`/dashboard/projects/${projectId}/banners/${bannerId}`);
    revalidatePath(`/dashboard/projects/${projectId}/banners/${bannerId}/edit`);

    return { status: "success", data: null };
  } catch (error) {
    return mutationError(error);
  }
}

export async function updateProductFromForm(projectId: string, productId: string, formData: FormData): ActionResponse<null> {
  try {
    await withContentImage("product", projectId, formData, async (imageUrl) =>
      baseAxios.put(`/admin/projects/${projectId}/menu-products/${productId}`, await productUpdatePayload(formData, imageUrl)),
    );
    if (asBoolean(formData, "removeImage") && !formFile(formData, "imageFile")) {
      await removeImageQuietly(asString(formData, "previousImageUrl"), "PRODUCTS", projectId);
    }
    revalidatePath(`/dashboard/projects/${projectId}/products`);
    revalidatePath(`/dashboard/projects/${projectId}/products/${productId}`);
    revalidatePath(`/dashboard/projects/${projectId}/products/${productId}/edit`);

    return { status: "success", data: null };
  } catch (error) {
    return mutationError(error);
  }
}

export async function updateEventFromForm(projectId: string, eventId: string, formData: FormData): ActionResponse<null> {
  try {
    await withContentImage("event", projectId, formData, async (imageUrl) =>
      baseAxios.put(`/admin/projects/${projectId}/events/${eventId}`, await eventUpdatePayload(formData, imageUrl)),
    );
    revalidatePath(`/dashboard/projects/${projectId}/events`);
    revalidatePath(`/dashboard/projects/${projectId}/events/${eventId}`);
    revalidatePath(`/dashboard/projects/${projectId}/events/${eventId}/edit`);

    return { status: "success", data: null };
  } catch (error) {
    return mutationError(error);
  }
}

export async function updateAwardFromForm(projectId: string, awardId: string, formData: FormData): ActionResponse<null> {
  try {
    await withContentImage("award", projectId, formData, async (imageUrl) =>
      baseAxios.put(`/admin/projects/${projectId}/awards/${awardId}`, await awardUpdatePayload(formData, imageUrl)),
    );
    revalidatePath(`/dashboard/projects/${projectId}/awards`);
    revalidatePath(`/dashboard/projects/${projectId}/awards/${awardId}`);
    revalidatePath(`/dashboard/projects/${projectId}/awards/${awardId}/edit`);

    return { status: "success", data: null };
  } catch (error) {
    return mutationError(error);
  }
}

const PROJECT_MEMBER_ROLES: readonly ProjectMemberRole[] = ["OWNER", "ADMIN", "MARKETING"];

type ProjectMembershipInput = {
  projectId: string;
  role: ProjectMemberRole;
};

type ExistingProjectMembershipInput = {
  projectId: string;
  memberId: string;
};

function parseAssignProjectRole(formData: FormData): ProjectMemberRole {
  const r = asString(formData, "assignProjectRole");
  if (r && (PROJECT_MEMBER_ROLES as readonly string[]).includes(r)) {
    return r as ProjectMemberRole;
  }
  return "MARKETING";
}

function isProjectMemberRole(value: unknown): value is ProjectMemberRole {
  return typeof value === "string" && (PROJECT_MEMBER_ROLES as readonly string[]).includes(value);
}

function parseProjectMemberships(formData: FormData): ProjectMembershipInput[] {
  const membershipsJson = asString(formData, "projectMembershipsJson");
  if (membershipsJson) {
    try {
      const parsed = JSON.parse(membershipsJson);
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed
        .map((item): ProjectMembershipInput | null => {
          if (!item || typeof item !== "object") {
            return null;
          }
          const projectId = typeof item.projectId === "string" ? item.projectId.trim() : "";
          const role = (item as { role?: unknown }).role;
          if (!projectId || !isProjectMemberRole(role)) {
            return null;
          }
          return { projectId, role };
        })
        .filter((item): item is ProjectMembershipInput => Boolean(item));
    } catch {
      return [];
    }
  }

  const role = parseAssignProjectRole(formData);
  return formData
    .getAll("assignProjectId")
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((projectId) => ({ projectId, role }));
}

function parseExistingProjectMemberships(formData: FormData): ExistingProjectMembershipInput[] {
  const existingJson = asString(formData, "existingProjectMembershipsJson");
  if (!existingJson) {
    return [];
  }

  try {
    const parsed = JSON.parse(existingJson);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((item): ExistingProjectMembershipInput | null => {
        if (!item || typeof item !== "object") {
          return null;
        }
        const projectId = typeof item.projectId === "string" ? item.projectId.trim() : "";
        const memberId = typeof item.memberId === "string" ? item.memberId.trim() : "";
        if (!projectId || !memberId) {
          return null;
        }
        return { projectId, memberId };
      })
      .filter((item): item is ExistingProjectMembershipInput => Boolean(item));
  } catch {
    return [];
  }
}

/**
 * Crea o actualiza membresía vía POST /admin/projects/:projectId/members (upsert en el API).
 * Solo debe invocarse cuando la sesión es SUPER_ADMIN.
 */
async function assignUserToProjectsFromForm(userId: string, formData: FormData): Promise<string[]> {
  const memberships = parseProjectMemberships(formData);
  const existingMemberships = parseExistingProjectMemberships(formData);
  const selectedProjectIds = new Set(memberships.map((item) => item.projectId));
  const errors: string[] = [];

  for (const existing of existingMemberships) {
    if (selectedProjectIds.has(existing.projectId)) {
      continue;
    }

    try {
      await baseAxios.delete(`/admin/projects/${existing.projectId}/members/${existing.memberId}`);
      revalidatePath(`/dashboard/projects/${existing.projectId}/members`);
    } catch (error) {
      let msg = "Error desconocido";
      if (isAxiosError(error) && error.response) {
        msg = parseApiError(error.response.data).description;
      } else {
        msg = parseApiError(error).description;
      }
      errors.push(`${existing.projectId}: ${msg}`);
    }
  }

  for (const membership of memberships) {
    try {
      await baseAxios.post(`/admin/projects/${membership.projectId}/members`, {
        userId,
        role: membership.role,
        isActive: true,
      });
      revalidatePath(`/dashboard/projects/${membership.projectId}/members`);
    } catch (error) {
      let msg = "Error desconocido";
      if (isAxiosError(error) && error.response) {
        msg = parseApiError(error.response.data).description;
      } else {
        msg = parseApiError(error).description;
      }
      errors.push(`${membership.projectId}: ${msg}`);
    }
  }

  return errors;
}

export async function createUser(formData: FormData): ActionResponse<{ userId: string; assignmentErrors?: string[] }> {
  try {
    const session = await getSession();
    const response = await withUserAvatar(PENDING_OWNER, formData, (avatarUrl) =>
      baseAxios.post<{ data: User }>("/admin/users", {
        name: asString(formData, "name"),
        email: asString(formData, "email"),
        password: asString(formData, "password"),
        platformRole: asString(formData, "platformRole") ?? "USER",
        avatarUrl,
        isActive: true,
      }),
    );

    const userId = response.data.data?.id;
    if (!userId) {
      return {
        status: "error",
        errors: [{ title: "Respuesta inválida", message: "El API no devolvió el identificador del usuario creado." }],
      };
    }

    let assignmentErrors: string[] | undefined;
    if (session?.platformRole === "SUPER_ADMIN") {
      const errs = await assignUserToProjectsFromForm(userId, formData);
      assignmentErrors = errs.length > 0 ? errs : undefined;
    }

    revalidatePath("/dashboard/admin/users");

    return {
      status: "success",
      data: { userId, assignmentErrors },
    };
  } catch (error) {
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
}

export async function updateUser(userId: string, formData: FormData): ActionResponse<{ assignmentErrors?: string[] }> {
  try {
    const session = await getSession();
    await withUserAvatar(userId, formData, (avatarUrl) =>
      baseAxios.put(`/admin/users/${userId}`, {
        name: asString(formData, "name"),
        email: asString(formData, "email"),
        password: asString(formData, "password"),
        platformRole: asString(formData, "platformRole") ?? "USER",
        avatarUrl,
        isActive: asBoolean(formData, "isActive"),
      }),
    );

    let assignmentErrors: string[] | undefined;
    if (session?.platformRole === "SUPER_ADMIN") {
      const errs = await assignUserToProjectsFromForm(userId, formData);
      assignmentErrors = errs.length > 0 ? errs : undefined;
    }

    revalidatePath("/dashboard/admin/users");
    revalidatePath(`/dashboard/admin/users/${userId}`);

    return {
      status: "success",
      data: { assignmentErrors },
    };
  } catch (error) {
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
}
