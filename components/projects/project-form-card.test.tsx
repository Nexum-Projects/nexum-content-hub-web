// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ createProject: vi.fn(), updateProject: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("@/app/actions/content", () => actions);
vi.mock("sonner", () => ({ toast }));

import type { Plan, Project } from "@/app/actions/content/types";
import { iconFileError, logoFileError, ProjectFormPage } from "./project-form-card";

const plans = [{ id: "plan-1", name: "Básico" }] as Plan[];
const texts = {
  backHref: "/atras",
  backLabel: "Volver",
  breadcrumbCurrent: "Nuevo",
  breadcrumbHref: "/dashboard/projects",
  breadcrumbParentLabel: "Proyectos",
  cancelHref: "/cancelar",
  description: "",
  footerHelper: "",
  submitLabel: "Guardar",
  title: "Proyecto",
};

beforeEach(() => vi.clearAllMocks());

it("no crea el proyecto si faltan el nombre y el plan", async () => {
  render(<ProjectFormPage {...texts} mode="create" plans={plans} />);
  await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

  expect(await screen.findByText("El nombre es obligatorio")).toBeTruthy();
  expect(toast.error).toHaveBeenCalledWith("Revisa los campos marcados antes de guardar.");
  expect(actions.createProject).not.toHaveBeenCalled();
});

it("crea el proyecto sin enviar datos de edición", async () => {
  render(<ProjectFormPage {...texts} mode="create" plans={plans} />);
  await userEvent.type(screen.getByLabelText(/Nombre/), "Café");
  await userEvent.type(screen.getByLabelText(/Dominio/), " cafe.test ");
  await userEvent.selectOptions(screen.getByRole("combobox"), "plan-1");
  await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

  await waitFor(() => expect(actions.createProject).toHaveBeenCalledOnce());
  expect(Object.fromEntries(actions.createProject.mock.calls[0][0])).toEqual({
    name: "Café",
    domain: "cafe.test",
    planId: "plan-1",
  });
});

it("al editar envía las imágenes actuales y muestra el error de la API", async () => {
  actions.updateProject.mockRejectedValue(new Error("Dominio repetido"));
  const project = { id: "p1", name: "Café", planId: "plan-1", logoUrl: "https://cdn.test/logo.png", avatar_url: "https://cdn.test/i.svg" };
  render(<ProjectFormPage {...texts} mode="edit" plans={plans} project={project as Project} projectId="p1" />);
  await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Dominio repetido"));
  const [id, data] = actions.updateProject.mock.calls[0];
  expect(id).toBe("p1");
  expect(Object.fromEntries(data)).toMatchObject({
    existingLogoUrl: "https://cdn.test/logo.png",
    existingAvatarUrl: "https://cdn.test/i.svg",
  });
});

it.each([
  ["logo.png", "image/png", 5 * 1024 * 1024 + 1, "El logo no debe superar 5MB"],
  ["icono.png", "image/png", 10, "El icono solo puede ser un archivo SVG"],
  ["icono.svg", "image/svg+xml", 2 * 1024 * 1024 + 1, "El icono no debe superar 2MB"],
])("rechaza %s (%s, %i bytes)", async (name, type, size, message) => {
  URL.createObjectURL = () => "blob:vista-previa";
  URL.revokeObjectURL = () => {};
  const { container } = render(<ProjectFormPage {...texts} mode="create" plans={plans} />);
  await userEvent.type(screen.getByLabelText(/Nombre/), "Café");
  await userEvent.selectOptions(screen.getByRole("combobox"), "plan-1");
  const [logo, icon] = container.querySelectorAll<HTMLInputElement>('input[type="file"]');
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  fireEvent.change(name.startsWith("logo") ? logo : icon, { target: { files: [file] } });
  await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

  expect(await screen.findByText(message)).toBeTruthy();
  expect(actions.createProject).not.toHaveBeenCalled();
});

const NO_LOGO = "El logo debe ser JPG, PNG o WEBP";
const NO_ICON = "El icono solo puede ser un archivo SVG";

it.each([
  [logoFileError, "logo.webp", "image/webp", null],
  [logoFileError, "logo.JPG", "", null],
  [logoFileError, "logo.gif", "image/gif", NO_LOGO],
  [logoFileError, "logo.gif", "", NO_LOGO],
  [iconFileError, "icono.SVG", "", null],
  [iconFileError, "icono.svg", "application/octet-stream", null],
  [iconFileError, "svg", "image/svg+xml", null],
  [iconFileError, "icono.txt", "", NO_ICON],
  [iconFileError, "icono.svg", "image/png", NO_ICON],
])("%o valida el formato de %s (%s)", (validate, name, type, message) => {
  expect(validate(new File(["x"], name, { type }))).toBe(message);
});
