// @vitest-environment jsdom
import { configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

const createProductFromForm = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("@/app/actions/content", () => ({ createProductFromForm }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("sonner", () => ({ toast }));

import type { ProductCategory } from "@/app/actions/content";
import { ProductForm } from "./product-form";

const categories = [
  { id: "c1", name: "Cafés", catalogKind: "MENU_ITEM" },
  { id: "c2", name: "Granos", catalogKind: "PACKAGED_COFFEE" },
] as unknown as ProductCategory[];

// Calcular la visibilidad de cada botón triplica lo que tardan estos formularios.
configure({ defaultHidden: true });

const user = userEvent.setup({ delay: null });
const save = () => user.click(screen.getByRole("button", { name: "Crear producto" }));
const toggle = (text: string) =>
  user.click(within(screen.getByText(text).closest(".justify-between") as HTMLElement).getByRole("switch"));
const photo = new File(["x"], "latte.png", { type: "image/png" });

beforeEach(() => {
  vi.clearAllMocks();
  URL.createObjectURL = () => "blob:vista-previa";
  URL.revokeObjectURL = () => {};
});

it("envía todos los datos y vuelve al listado", async () => {
  createProductFromForm.mockResolvedValue({ status: "success" });
  const { container } = render(<ProductForm categories={categories} projectId="p1" />);

  await user.type(screen.getByLabelText(/Nombre/), "Latte");
  await toggle("Definir precio");
  await user.type(screen.getByLabelText("Precio"), "28.5");
  await toggle("Definir medida o cantidad");
  await user.type(screen.getByLabelText("Cantidad"), "340");
  await toggle("Publicado");
  await toggle("Destacado");
  await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, photo);
  expect(screen.getByText("Q28.50")).toBeTruthy();
  expect(screen.getByAltText("Producto seleccionado").getAttribute("src")).toBe("blob:vista-previa");
  await save();

  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/projects/p1/products"));
  const [projectId, data] = createProductFromForm.mock.calls[0];
  expect(projectId).toBe("p1");
  expect(Object.fromEntries(data)).toMatchObject({
    name: "Latte",
    imageFile: photo,
    measurementValue: "340",
    measurementUnit: "GRAMS",
    price: "28.5",
    isPublished: "on",
    isFeatured: "on",
  });
  expect(toast.success).toHaveBeenCalledOnce();
});

it("no guarda con una imagen rechazada y avisa al salir con cambios", async () => {
  const { container } = render(<ProductForm categories={categories} projectId="p1" />);
  const leave = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
  expect(leave()).toBe(false);
  await user.type(screen.getByLabelText(/Nombre/), "Latte");
  expect(leave()).toBe(true);
  const gif = new File(["x"], "latte.gif", { type: "image/gif" });
  fireEvent.change(container.querySelector('input[type="file"]') as Element, { target: { files: [gif] } });
  await save();
  expect(screen.getByText("La imagen debe ser JPG, PNG o WEBP.")).toBeTruthy();
  expect(createProductFromForm).not.toHaveBeenCalled();
});

it("pide el precio y la medida solo si están activados", async () => {
  createProductFromForm.mockResolvedValue({ status: "error", errors: [{ title: "Sin permiso", message: "No puedes crear" }] });
  render(<ProductForm categories={categories} projectId="p1" />);
  await user.type(screen.getByLabelText(/Nombre/), "Latte");
  await toggle("Definir precio");
  await toggle("Definir medida o cantidad");
  await save();
  expect(await screen.findByText("Ingresa el precio o desactiva la opción.")).toBeTruthy();
  expect(screen.getByText("Ingresa la cantidad o desactiva la opción.")).toBeTruthy();
  expect(createProductFromForm).not.toHaveBeenCalled();

  await toggle("Definir precio");
  await toggle("Definir medida o cantidad");
  await save();
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Sin permiso", { description: "No puedes crear" }));
  const data = Object.fromEntries(createProductFromForm.mock.calls[0][1]);
  expect(data).not.toHaveProperty("price");
  expect(data).not.toHaveProperty("measurementValue");
  expect(router.push).not.toHaveBeenCalled();
});

it("cambia la categoría con el tipo y cancela sin guardar", async () => {
  render(<ProductForm categories={categories} projectId="p1" />);
  await user.selectOptions(screen.getByLabelText("Tipo"), "PACKAGED_COFFEE");
  await waitFor(() => expect((screen.getByLabelText(/Categoría/) as HTMLSelectElement).value).toBe("c2"));
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(router.push).toHaveBeenCalledWith("/dashboard/projects/p1/products");
  expect(createProductFromForm).not.toHaveBeenCalled();
});
