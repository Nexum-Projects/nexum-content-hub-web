import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { redirect } from "next/navigation";
import { beforeEach, expect, it, vi } from "vitest";

const { api, revalidatePath } = vi.hoisted(() => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  revalidatePath: vi.fn(),
}));
vi.mock("../baseAxios", () => ({ default: api }));
vi.mock("next/cache", () => ({ revalidatePath }));

import { adjustVariantStock, createVariant, deactivateVariant, fetchStoreProducts, updateVariant, type ProductVariant } from "./store";

const variant: ProductVariant = { id: "v1", productId: "p1", name: "M", priceCents: 15000, stock: 3, sortOrder: 0 };
const details = { name: "M", priceCents: 15000 };

function failure(status?: number, body: unknown = { message: "fallo" }) {
  const config = { headers: new AxiosHeaders() };
  const response = status
    ? ({ status, data: body, statusText: "", headers: {}, config } as AxiosResponse)
    : undefined;
  return new AxiosError("Network Error", "ERR", config, undefined, response);
}

beforeEach(() => vi.resetAllMocks());

it("llama a cada endpoint de la tienda y refresca la página", async () => {
  [api.get, api.post, api.put, api.delete].forEach((method) => method.mockResolvedValue({ data: { data: variant } }));
  const variants = "/admin/projects/pr/store/products/p1/variants";

  await fetchStoreProducts("pr");
  expect(revalidatePath).not.toHaveBeenCalled();
  await createVariant("pr", "p1", { ...details, stock: 2 });
  await updateVariant("pr", variant, details);
  await adjustVariantStock("pr", variant, -2);
  await deactivateVariant("pr", variant);

  expect(api.get).toHaveBeenCalledWith("/admin/projects/pr/store/products");
  expect(api.post).toHaveBeenCalledWith(variants, { ...details, stock: 2 });
  expect(api.put).toHaveBeenCalledWith(`${variants}/v1`, details);
  expect(api.post).toHaveBeenCalledWith(`${variants}/v1/stock-adjustments`, { delta: -2 });
  expect(api.delete).toHaveBeenCalledWith(`${variants}/v1`);
  expect(revalidatePath).toHaveBeenCalledTimes(4);
});

it.each([
  [undefined, 0],
  [502, 0],
  [400, 1],
  [404, 1],
  [409, 1],
])("con un fallo %s del API refresca la página %i veces", async (status, times) => {
  api.post.mockRejectedValue(failure(status));

  const result = await adjustVariantStock("pr", variant, 1);

  expect(result.status).toBe("error");
  expect(revalidatePath).toHaveBeenCalledTimes(times);
});

it("deja pasar la redirección de una sesión caducada", async () => {
  api.post.mockImplementation(async () => redirect("/logout"));

  await expect(adjustVariantStock("pr", variant, 1)).rejects.toThrow("NEXT_REDIRECT");
});

const html = "<!DOCTYPE html>Bad Gateway";

it.each([
  [undefined, html],
  [404, html],
  [502, html],
  [500, { message: "Internal server error" }],
])("con un fallo %s que no es un rechazo del API muestra un mensaje fijo y no refresca", async (status, body) => {
  api.post.mockRejectedValue(failure(status, body));

  const result = await adjustVariantStock("pr", variant, 1);

  expect(result).toMatchObject({ errors: [{ title: "El servicio no responde", message: "Intenta nuevamente en unos segundos." }] });
  expect(revalidatePath).not.toHaveBeenCalled();
});

it.each([
  [400, "variant name already exists in this product", "Nombre en uso"],
  [400, "sku already exists in this project", "SKU en uso"],
  [400, "stock is not enough", "Existencias insuficientes"],
  [400, "menu items are not sold in the store", "Producto del menú"],
  [404, "Variant not found", "La presentación ya no existe"],
  [404, "Product not found", "El producto ya no existe"],
  [409, "Unique constraint violation on a field", "Dato en uso"],
])("traduce el error %i «%s»", async (status, message, title) => {
  api.post.mockRejectedValue(failure(status, { message }));

  const result = await createVariant("pr", "p1", { ...details, stock: 1 });

  expect(result).toMatchObject({ status: "error", errors: [{ title, statusCode: status }] });
});
