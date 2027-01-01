"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { isAxiosError } from "axios";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { MenuProductType } from "@/lib/menu-product-type";
import { parseApiError } from "@/utils/helpers/parse-api-error";

export type ProductVariant = {
  id: string;
  productId: string;
  name: string;
  sku?: string | null;
  priceCents: number;
  stock: number;
  sortOrder: number;
};

export type StoreProduct = {
  id: string;
  name: string;
  imageUrl?: string | null;
  type: MenuProductType;
  isPublished: boolean;
  isAvailable: boolean;
  variants: ProductVariant[];
};

export type VariantDetails = { name: string; sku?: string; priceCents: number };

/** Sin respuesta del API, con un 5xx o con un cuerpo que no es JSON, el texto puede venir de un proxy: no se muestra. */
const UNAVAILABLE = { title: "El servicio no responde", description: "Intenta nuevamente en unos segundos." };

async function request<T>(call: () => Promise<{ data: { data: T } }>): ActionResponse<T> {
  try {
    const response = await call();
    return { status: "success", data: response.data.data };
  } catch (error) {
    unstable_rethrow(error);
    const response = isAxiosError(error) ? error.response : undefined;
    const fromApi = response && response.status < 500 && typeof response.data === "object";
    const { title, description } = fromApi ? parseApiError(response.data) : UNAVAILABLE;
    return {
      status: "error",
      errors: [{ title, message: description, ...(response ? { statusCode: response.status } : {}) }],
    };
  }
}

/** Respuestas que indican que la página quedó desactualizada. Con el API caído no se revalida: se perdería el formulario. */
const STALE_PAGE_STATUS = new Set([400, 404, 409]);

async function mutate<T>(projectId: string, call: () => Promise<{ data: { data: T } }>): ActionResponse<T> {
  const result = await request(call);
  if (result.status === "success" || STALE_PAGE_STATUS.has(result.errors[0]?.statusCode ?? 0)) {
    revalidatePath(`/dashboard/projects/${projectId}/store`);
  }
  return result;
}

const productsUrl = (projectId: string) => `/admin/projects/${projectId}/store/products`;
const variantsUrl = (projectId: string, productId: string) => `${productsUrl(projectId)}/${productId}/variants`;

export async function fetchStoreProducts(projectId: string): ActionResponse<StoreProduct[]> {
  return request(() => baseAxios.get(productsUrl(projectId)));
}

export async function createVariant(
  projectId: string,
  productId: string,
  payload: VariantDetails & { stock: number },
): ActionResponse<ProductVariant> {
  return mutate(projectId, () => baseAxios.post(variantsUrl(projectId, productId), payload));
}

export async function updateVariant(projectId: string, variant: ProductVariant, payload: VariantDetails): ActionResponse<ProductVariant> {
  return mutate(projectId, () => baseAxios.put(`${variantsUrl(projectId, variant.productId)}/${variant.id}`, payload));
}

export async function adjustVariantStock(projectId: string, variant: ProductVariant, delta: number): ActionResponse<ProductVariant> {
  return mutate(projectId, () =>
    baseAxios.post(`${variantsUrl(projectId, variant.productId)}/${variant.id}/stock-adjustments`, { delta }),
  );
}

export async function deactivateVariant(projectId: string, variant: ProductVariant): ActionResponse<ProductVariant> {
  return mutate(projectId, () => baseAxios.delete(`${variantsUrl(projectId, variant.productId)}/${variant.id}`));
}
