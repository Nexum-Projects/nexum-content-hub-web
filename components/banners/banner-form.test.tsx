// @vitest-environment jsdom
import { configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

const createBannerFromForm = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("@/app/actions/content", () => ({ createBannerFromForm }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("sonner", () => ({ toast }));

import { BannerForm } from "./banner-form";

// Calcular la visibilidad de cada botón triplica lo que tardan estos formularios.
configure({ defaultHidden: true });

const user = userEvent.setup({ delay: null });
const photo = new File(["x"], "portada.png", { type: "image/png" });
const save = () => user.click(screen.getByRole("button", { name: "Crear banner" }));
const add = () => user.click(screen.getByRole("button", { name: "Agregar botón" }));

beforeEach(() => {
  vi.clearAllMocks();
  URL.createObjectURL = () => "blob:vista-previa";
  URL.revokeObjectURL = () => {};
});

it("exige título e imagen", async () => {
  render(<BannerForm projectId="p1" />);
  await save();
  expect(await screen.findByText("El título es requerido")).toBeTruthy();
  expect(screen.getByText("Selecciona una imagen")).toBeTruthy();
  expect(createBannerFromForm).not.toHaveBeenCalled();
});

it("no cambia en silencio una imagen rechazada por la anterior y avisa al salir con cambios", async () => {
  const { container } = render(<BannerForm projectId="p1" />);
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  await user.type(screen.getByLabelText(/Título/, { selector: "input" }), "Hola");
  expect(window.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(false);
  await user.upload(input, photo);
  fireEvent.change(input, { target: { files: [new File(["x"], "otra.gif", { type: "image/gif" })] } });
  await save();
  expect(createBannerFromForm).not.toHaveBeenCalled();
});

it("envía el banner con sus botones en orden", async () => {
  createBannerFromForm.mockResolvedValueOnce({ status: "error", errors: [{ title: "Sin espacio", message: "Límite" }] });
  createBannerFromForm.mockResolvedValueOnce({ status: "success" });
  const { container } = render(<BannerForm projectId="p1" />);
  await user.type(screen.getByLabelText(/Título/, { selector: "input" }), "Hola");
  await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, photo);
  await user.click(screen.getByRole("switch", { name: "Publicado" }));
  await add();
  await add();
  await add();
  expect(screen.getByText("Muchos botones")).toBeTruthy();
  await user.click(screen.getAllByRole("button", { name: "Eliminar botón" })[1]);
  const labels = screen.getAllByPlaceholderText("Ej. Ver menú");
  const urls = screen.getAllByPlaceholderText("Ej. /menu");
  await user.type(labels[0], "Menú");
  await user.type(urls[0], "/menu");
  await user.type(labels[1], "Mapa");
  await user.type(urls[1], "/mapa");
  await user.selectOptions(container.querySelectorAll("select")[2], "SECONDARY");

  await save();
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Sin espacio", { description: "Límite" }));
  expect(router.push).not.toHaveBeenCalled();
  await save();
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/projects/p1/banners"));

  const data = Object.fromEntries(createBannerFromForm.mock.calls[1][1]);
  expect(data).toMatchObject({ title: "Hola", imageFile: photo, isPublished: "on" });
  const common = { target: "_self", isActive: true };
  expect(JSON.parse(data.buttonsJson as string)).toEqual([
    { ...common, label: "Menú", url: "/menu", variant: "PRIMARY", sortOrder: 0 },
    { ...common, label: "Mapa", url: "/mapa", variant: "SECONDARY", sortOrder: 1 },
  ]);
});
