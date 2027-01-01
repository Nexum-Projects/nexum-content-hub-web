// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { actions, permission } = vi.hoisted(() => ({
  actions: { adjustVariantStock: vi.fn(), createVariant: vi.fn(), deactivateVariant: vi.fn(), updateVariant: vi.fn() },
  permission: { canWrite: true },
}));
vi.mock("@/app/actions/content/store", () => actions);
vi.mock("@/components/app/project-permissions", () => ({
  WriteOnly: ({ children }: { children: React.ReactNode }) => (permission.canWrite ? children : null),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

import type { StoreProduct } from "@/app/actions/content/store";
import { StoreProductsClient } from "./store-products-client";

const shirt: StoreProduct = {
  id: "p1",
  name: "Camisa",
  type: "MERCHANDISE",
  isPublished: true,
  isAvailable: true,
  variants: [{ id: "v1", productId: "p1", name: "M / Negro", sku: "CAM-M", priceCents: 15000, stock: 5, sortOrder: 0 }],
};
const withStock = (stock: number) => ({ ...shirt, variants: [{ ...shirt.variants[0], stock }] });

let root: Root;
const render = (products: StoreProduct[]) => act(async () => root.render(<StoreProductsClient products={products} projectId="pr" />));
const field = (name: string) => document.querySelector<HTMLInputElement>(`[role=dialog] input[name=${name}]`)!;
const button = (text: string) => [...document.querySelectorAll("button")].find((found) => found.textContent?.includes(text))!;
const alertText = () => document.querySelector("[role=dialog] [role=alert]")?.textContent;
const click = (element: Element) => act(async () => void element.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const press = (target: Element | Document, key: string) =>
  act(async () => void target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
const submit = () =>
  act(
    async () =>
      void document.querySelector("[role=dialog] form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
const dialogIsOpen = () => document.querySelector("[role=dialog]") !== null;

async function choose(option: string) {
  await press(document.querySelector("#variant-v1 button")!, "Enter");
  await click([...document.querySelectorAll("[role=menuitem]")].find((item) => item.textContent?.includes(option))!);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  Element.prototype.scrollIntoView = vi.fn();
  permission.canWrite = true;
  Object.values(actions).forEach((action) => action.mockReset().mockResolvedValue({ status: "success", data: {} }));
  root = createRoot(document.body.appendChild(document.createElement("div")));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
});

it("crea una presentación con el precio en centavos", async () => {
  await render([shirt]);
  await click(button("Agregar presentación"));
  field("name").value = "L / Negro";
  field("price").value = "1.15";
  field("stock").value = "4";
  await submit();

  expect(actions.createVariant).toHaveBeenCalledWith("pr", "p1", { name: "L / Negro", sku: "", priceCents: 115, stock: 4 });
  expect(dialogIsOpen()).toBe(false);
});

it("edita y quita una presentación", async () => {
  await render([shirt]);
  await choose("Editar");
  expect(field("price").value).toBe("150.00");
  field("price").value = "160";
  await submit();
  expect(actions.updateVariant).toHaveBeenCalledWith("pr", shirt.variants[0], { name: "M / Negro", sku: "CAM-M", priceCents: 16000 });

  await choose("Quitar");
  await submit();
  expect(actions.deactivateVariant).toHaveBeenCalledWith("pr", shirt.variants[0]);
  await vi.waitFor(() => expect(document.activeElement).toBe(button("Agregar presentación")));
});

it("conserva el formulario con un clic fuera o si la lista queda vacía", async () => {
  await render([shirt]);
  await click(button("Agregar presentación"));
  field("name").value = "L / Negro";
  await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
  const outside = new MouseEvent("pointerdown", { bubbles: true });
  await act(async () => void document.body.dispatchEvent(outside));
  await click(document.body);
  await render([]);

  expect(field("name").value).toBe("L / Negro");
  await press(document, "Escape");
  expect(document.body.textContent).toContain("Aún no hay productos para vender");
});

it("muestra el error en el formulario y conserva lo escrito, también si falla la conexión", async () => {
  await render([shirt]);
  await click(button("Agregar presentación"));
  field("name").value = "M / Negro";
  actions.createVariant.mockResolvedValueOnce({ status: "error", errors: [{ title: "Nombre en uso", message: "Ya existe." }] });
  await submit();
  expect(alertText()).toContain("Nombre en uso");

  actions.createVariant.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await submit();
  expect(alertText()).toContain("Revisa tu conexión");
  expect(field("name").value).toBe("M / Negro");
});

it("el ajuste rechaza 0 y usa las existencias recién cargadas", async () => {
  await render([shirt]);
  await choose("Ajustar existencias");
  field("delta").value = "0";
  await submit();
  expect(actions.adjustVariantStock).not.toHaveBeenCalled();
  expect(alertText()).toContain("distinto de 0");

  await render([withStock(1)]);
  expect(document.querySelector("[role=dialog]")?.textContent).toContain("Existencias actuales: 1");
  expect(field("delta").min).toBe("-1");
});

it("no se cierra mientras guarda y devuelve el foco al cerrar", async () => {
  await render([shirt]);
  await choose("Ajustar existencias");
  field("delta").value = "2";
  const pending = Promise.withResolvers<unknown>();
  actions.adjustVariantStock.mockReturnValueOnce(pending.promise);
  await submit();
  await press(document, "Escape");
  expect(dialogIsOpen()).toBe(true);

  await act(async () => pending.resolve({ status: "success", data: {} }));
  await vi.waitFor(() => expect(document.activeElement).toBe(document.querySelector("#variant-v1 button")));
  expect(dialogIsOpen()).toBe(false);
});

it("sin permiso de escritura no muestra acciones", async () => {
  permission.canWrite = false;
  await render([shirt]);
  expect(document.body.textContent).toContain("M / Negro");
  expect(document.querySelector("button")).toBeNull();
});
