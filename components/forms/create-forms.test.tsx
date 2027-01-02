// @vitest-environment jsdom
import { configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  createAwardFromForm: vi.fn(),
  createEventFromForm: vi.fn(),
  createProductCategory: vi.fn(),
  updateProductCategory: vi.fn(),
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("@/app/actions/content", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/components/events/event-location-picker", () => ({
  EventLocationPicker: ({ onChange }: { onChange: (value: unknown) => void }) => (
    <button onClick={() => onChange({ latitude: 14, longitude: -90, fullAddress: "Zona 1" })} type="button">
      Elegir lugar
    </button>
  ),
}));
vi.mock("@/components/events/event-datetime-picker", () => ({
  EventDateTimePicker: ({ label, onChange, value }: { label: string; onChange: (value: string) => void; value?: string }) => (
    <input aria-label={label} onChange={(event) => onChange(event.target.value)} type="datetime-local" value={value} />
  ),
}));

import { AwardForm } from "@/components/awards/award-form";
import { CategoryForm } from "@/components/categories/category-form";
import { EventForm } from "@/components/events/event-form";

// Calcular la visibilidad de cada botón triplica lo que tardan estos formularios.
configure({ defaultHidden: true });

const user = userEvent.setup({ delay: null });
const photo = new File(["x"], "foto.png", { type: "image/png" });
const title = () => screen.getByLabelText(/^(Título|Nombre)/, { selector: "input" });
const click = (name: string | RegExp) => user.click(screen.getByRole("button", { name }));
const toggle = (text: string) =>
  user.click(screen.getByRole("switch", { name: text }));
const upload = () => user.upload(document.querySelector('input[type="file"]') as HTMLInputElement, photo);
const type = (id: string, value: string) => fireEvent.change(document.querySelector(id) as Element, { target: { value } });
const date = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  for (const action of Object.values(actions)) action.mockResolvedValue({ status: "success" });
  URL.createObjectURL = () => "blob:nueva";
  URL.revokeObjectURL = () => {};
});

it("evento: pide los datos activados y los envía", async () => {
  render(<EventForm projectId="p1" />);
  await user.type(title(), "Jazz");
  await upload();
  date(/Fecha.*inicio/i, "2027-02-01T12:00");
  date(/Fecha.*fin/i, "2027-02-01T10:00");
  await toggle("Definir cupo máximo");
  await toggle("Definir precio de entrada");
  await toggle("Definir ubicación");
  await click("Crear evento");
  for (const message of [
    "La fecha fin no puede ser anterior a la fecha inicio",
    "Ingresa el cupo máximo o desactiva la opción.",
    "Ingresa el precio o desactiva la opción.",
    "Selecciona una ubicación o desactiva la opción.",
  ]) {
    expect(await screen.findByText(message)).toBeTruthy();
  }

  date(/Fecha.*fin/i, "2027-02-01T14:00");
  type("#capacity", "80");
  type("#price", "125");
  await click("Elegir lugar");
  await toggle("Publicado");
  await toggle("Destacado");
  await click("Crear evento");
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/projects/p1/events"));
  expect(Object.fromEntries(actions.createEventFromForm.mock.calls[0][1])).toMatchObject({
    title: "Jazz", imageFile: photo, startDate: "2027-02-01T12:00", endDate: "2027-02-01T14:00", capacity: "80", price: "125",
    locationLatitude: "14", locationLongitude: "-90", locationFullAddress: "Zona 1", status: "ACTIVE", isPublished: "on", isFeatured: "on",
  });
});

it("logro: muestra el error de la API y luego guarda", async () => {
  actions.createAwardFromForm.mockResolvedValueOnce({ status: "error", errors: [{ title: "Sin permiso", message: "No" }] });
  render(<AwardForm projectId="p1" />);
  await click("Crear logro");
  expect(await screen.findByText("Selecciona una imagen")).toBeTruthy();
  fireEvent.change(title(), { target: { value: "Premio" } });
  await upload();
  await toggle("Publicado");
  await toggle("Destacado");
  await click("Crear logro");
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Sin permiso", { description: "No" }));
  await click("Crear logro");
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/projects/p1/awards"));
  expect(Object.fromEntries(actions.createAwardFromForm.mock.calls[1][1])).toEqual({
    title: "Premio", description: "", imageFile: photo, isPublished: "on", isFeatured: "on",
  });
});

it.each([
  ["evento", <EventForm key="e" projectId="p1" />],
  ["logro", <AwardForm key="a" projectId="p1" />],
  ["categoría", <CategoryForm key="c" projectId="p1" />],
])("%s: avisa al salir con cambios sin guardar", async (_name, form) => {
  const leave = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
  render(form);
  expect(leave()).toBe(false);
  await user.type(title(), "Algo");
  expect(leave()).toBe(true);
});

it.each([
  ["eventos", <EventForm key="e" projectId="p1" />, "events"],
  ["logros", <AwardForm key="a" projectId="p1" />, "awards"],
])("cancelar vuelve a %s", async (_name, form, path) => {
  render(form);
  await click("Cancelar");
  expect(router.push).toHaveBeenCalledWith(`/dashboard/projects/p1/${path}`);
});

it("categoría: crea con sección y edita sin ella", async () => {
  const { unmount } = render(<CategoryForm projectId="p1" />);
  await user.type(title(), "Calientes");
  await click(/^(Crear|Guardar)/);
  await waitFor(() =>
    expect(actions.createProductCategory).toHaveBeenCalledWith("p1", {
      name: "Calientes", catalogKind: "MENU_ITEM", menuSection: "DRINKS", description: null, isPublished: false,
    }),
  );
  unmount();

  actions.updateProductCategory.mockResolvedValueOnce({ status: "error", errors: [] });
  render(<CategoryForm category={{ id: "c1", name: "Tazas", catalogKind: "MERCHANDISE", isPublished: true }} projectId="p1" />);
  await toggle("Publicada");
  await click(/^(Crear|Guardar)/);
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("No se pudo guardar la categoría", { description: undefined }));
  expect(actions.updateProductCategory).toHaveBeenCalledWith("p1", "c1", {
    name: "Tazas", catalogKind: "MERCHANDISE", menuSection: null, description: null, isPublished: false,
  });
});
