// @vitest-environment jsdom
import { configure, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  updateAwardFromForm: vi.fn(),
  updateBannerFromForm: vi.fn(),
  updateEventFromForm: vi.fn(),
  updateProductFromForm: vi.fn(),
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

import { AwardEditForm, BannerEditForm, EventEditForm, ProductEditForm } from "./content-edit-forms";

// Calcular la visibilidad de cada botón triplica lo que tardan estos formularios.
configure({ defaultHidden: true });

const user = userEvent.setup({ delay: null });
const OLD = "https://cdn.test/actual.png";
const photo = new File(["x"], "nueva.png", { type: "image/png" });
const click = (name: string) => user.click(screen.getByRole("button", { name }));
const toggle = (text: string) =>
  user.click(screen.getByRole("switch", { name: text }));
const upload = () => user.upload(document.querySelector('input[type="file"]') as HTMLInputElement, photo);
const sent = (action: ReturnType<typeof vi.fn>, call = 0) => Object.fromEntries(action.mock.calls[call][2]);

beforeEach(() => {
  vi.clearAllMocks();
  for (const action of Object.values(actions)) action.mockResolvedValue({ status: "success" });
  URL.createObjectURL = () => "blob:nueva";
  URL.revokeObjectURL = () => {};
});

describe("producto", () => {
  const product = { id: "x", name: "Latte", type: "OTHER", imageUrl: OLD, priceCents: 2850, measurementValue: 340, sortOrder: 4 } as const;
  const edit = (values = {}) => render(<ProductEditForm categories={[]} product={{ ...product, ...values }} projectId="p1" />);

  it("sin cambios conserva los datos actuales", async () => {
    edit();
    await click("Guardar producto");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/projects/p1/products"));
    expect(actions.updateProductFromForm.mock.calls[0].slice(0, 2)).toEqual(["p1", "x"]);
    expect(sent(actions.updateProductFromForm)).toEqual({
      name: "Latte", type: "OTHER", previousImageUrl: OLD, imageUrl: OLD, measurementValue: "340",
      measurementUnit: "GRAMS", price: "28.50", isAvailable: "on", isActive: "on", sortOrder: "4",
    });
  });

  it("elimina la imagen, el precio y la medida", async () => {
    edit();
    await click("Eliminar imagen actual");
    await toggle("Definir precio");
    await toggle("Definir medida o cantidad");
    await click("Guardar producto");
    await waitFor(() => expect(actions.updateProductFromForm).toHaveBeenCalled());
    const data = sent(actions.updateProductFromForm);
    expect(data).toMatchObject({ removeImage: "on", previousImageUrl: OLD });
    for (const key of ["imageUrl", "price", "measurementValue", "measurementUnit"]) expect(data).not.toHaveProperty(key);
  });

  it("reemplaza la imagen y muestra el error de la API", async () => {
    actions.updateProductFromForm.mockResolvedValue({ status: "error", errors: [{ message: "Nombre repetido" }] });
    edit();
    await upload();
    await click("Guardar producto");
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Nombre repetido"));
    expect(sent(actions.updateProductFromForm)).toMatchObject({ imageFile: photo, previousImageUrl: OLD });
    expect(router.push).not.toHaveBeenCalled();
  });

  it("valida nombre, categoría, precio y cantidad", async () => {
    edit({ type: "MENU_ITEM", priceCents: null, measurementValue: null });
    await user.clear(screen.getByLabelText("Nombre"));
    await toggle("Definir precio");
    await toggle("Definir medida o cantidad");
    await user.type(screen.getByLabelText("Cantidad"), "mucho");
    await click("Guardar producto");
    expect(await screen.findByText("El nombre es requerido.")).toBeTruthy();
    expect(screen.getByText("Ingresa el precio o desactiva la opción.")).toBeTruthy();
    expect(screen.getByText("Usa una cantidad válida, por ejemplo 340.")).toBeTruthy();
    expect(screen.getByText(/No hay categorías de este catálogo/)).toBeTruthy();
    expect(actions.updateProductFromForm).not.toHaveBeenCalled();
  });
});

it.each([
  ["producto", <ProductEditForm categories={[]} key="p" product={{ id: "x", name: "Latte", type: "OTHER", imageUrl: OLD }} projectId="p1" />],
  ["evento", <EventEditForm event={{ id: "e", title: "Cata", imageUrl: OLD, startDate: "2027-01-02T12:00:00Z" }} key="e" projectId="p1" />],
  ["logro", <AwardEditForm award={{ id: "a", title: "Oro", imageUrl: OLD }} key="a" projectId="p1" />],
])("%s: muestra la imagen elegida y al quitarla vuelve la actual", async (_name, form) => {
  const revoked = vi.fn();
  URL.revokeObjectURL = revoked;
  render(form);
  const shown = () => screen.getByAltText("Vista previa del archivo").getAttribute("src");
  const count = (src: string) => [...document.querySelectorAll("img")].filter((img) => img.getAttribute("src") === src).length;
  const before = count(OLD);
  expect(shown()).toBe(OLD);
  await upload();
  expect(shown()).toBe("blob:nueva");
  expect(count("blob:nueva")).toBe(2);
  expect(screen.getByText("nueva.png")).toBeTruthy();
  expect(revoked).not.toHaveBeenCalled();

  await click("Quitar archivo");
  expect(shown()).toBe(OLD);
  expect(count("blob:nueva")).toBe(0);
  expect(count(OLD)).toBe(before);
});

describe("banner", () => {
  const banner = {
    id: "b", title: "Hola", imageUrl: OLD,
    buttons: [{ label: "Mapa", url: "/mapa", sortOrder: 2 }, { label: "Menú", url: "/menu", sortOrder: 1 }],
  };

  it("edita los botones y respeta su orden", async () => {
    render(<BannerEditForm banner={banner} projectId="p1" />);
    await user.selectOptions(screen.getAllByLabelText("Variante")[0], "SECONDARY");
    await user.clear(screen.getAllByLabelText("URL destino")[1]);
    await user.type(screen.getAllByLabelText("URL destino")[1], "/lugar");
    await click("Guardar banner");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/projects/p1/banners"));
    const data = sent(actions.updateBannerFromForm);
    expect(data).toMatchObject({ title: "Hola", imageUrl: OLD, isActive: "on", sortOrder: "0" });
    const common = { target: "_self", isActive: true };
    expect(JSON.parse(data.buttonsJson as string)).toEqual([
      { ...common, label: "Menú", url: "/menu", variant: "SECONDARY", sortOrder: 0 },
      { ...common, label: "Mapa", url: "/lugar", variant: "PRIMARY", sortOrder: 1 },
    ]);
  });

  it("quita un botón", async () => {
    render(<BannerEditForm banner={banner} projectId="p1" />);
    await user.click(screen.getAllByRole("button", { name: "Eliminar botón" })[0]);
    expect(screen.getAllByLabelText("URL destino")).toHaveLength(1);
  });

  it("exige una imagen si no tenía", async () => {
    render(<BannerEditForm banner={{ id: "b", title: "Hola" }} projectId="p1" />);
    await click("Guardar banner");
    expect(await screen.findByText("Selecciona una imagen para el banner.")).toBeTruthy();
    expect(actions.updateBannerFromForm).not.toHaveBeenCalled();
  });
});

describe("evento", () => {
  const event = {
    id: "e", title: "Jazz", imageUrl: OLD, startDate: "2027-02-01T18:00:00Z", endDate: "2027-02-01T20:00:00Z",
    capacity: 80, priceCents: 12500, location: { latitude: 14.6, longitude: -90.5, fullAddress: "Zona 10" },
  };

  it("sin cambios conserva fechas, cupo, precio y lugar", async () => {
    render(<EventEditForm event={event} projectId="p1" />);
    await user.selectOptions(screen.getByLabelText("Estado"), "FINISHED");
    await click("Guardar evento");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/projects/p1/events"));
    expect(sent(actions.updateEventFromForm)).toMatchObject({
      startDate: "2027-02-01T12:00", endDate: "2027-02-01T14:00", capacity: "80", price: "125.00", status: "FINISHED",
      locationLatitude: "14.6", locationLongitude: "-90.5", locationFullAddress: "Zona 10",
    });
  });

  it("quita cupo, precio y lugar", async () => {
    render(<EventEditForm event={event} projectId="p1" />);
    await toggle("Definir cupo máximo");
    await toggle("Definir precio de entrada");
    await toggle("Definir ubicación");
    await click("Guardar evento");
    await waitFor(() => expect(actions.updateEventFromForm).toHaveBeenCalled());
    const data = sent(actions.updateEventFromForm);
    expect(data.removeLocation).toBe("on");
    for (const key of ["capacity", "price", "locationLatitude"]) expect(data).not.toHaveProperty(key);
  });

  it("pide los datos activados y una fecha de fin posterior", async () => {
    render(<EventEditForm event={{ id: "e", title: "Jazz", startDate: event.endDate, endDate: event.startDate }} projectId="p1" />);
    await toggle("Definir cupo máximo");
    await toggle("Definir precio de entrada");
    await toggle("Definir ubicación");
    await click("Guardar evento");
    for (const message of [
      "La fecha de fin debe ser posterior al inicio.",
      "Ingresa el cupo máximo o desactiva la opción.",
      "Ingresa el precio o desactiva la opción.",
      "Selecciona una ubicación o desactiva la opción.",
    ]) {
      expect(await screen.findByText(message)).toBeTruthy();
    }
    await click("Elegir lugar");
    await waitFor(() => expect(screen.queryByText("Selecciona una ubicación o desactiva la opción.")).toBeNull());
  });
});

it("logro: guarda la fuente, la publicación y el destacado", async () => {
  actions.updateAwardFromForm.mockResolvedValueOnce({ status: "error", errors: [] });
  render(<AwardEditForm award={{ id: "a", title: "Premio", awardedAt: "2027-01-10T06:00:00Z", isPublished: true }} projectId="p1" />);
  await user.type(screen.getByLabelText("Fuente"), "Revista");
  await user.type(screen.getByLabelText("URL fuente"), "https://r.test");
  await toggle("Destacado");
  await toggle("Publicado");
  await click("Guardar logro");
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("No se pudo guardar el logro."));
  await click("Guardar logro");
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/projects/p1/awards"));
  expect(sent(actions.updateAwardFromForm, 1)).not.toHaveProperty("isPublished");
  expect(sent(actions.updateAwardFromForm, 1)).toMatchObject({
    title: "Premio", sourceName: "Revista", sourceUrl: "https://r.test", isFeatured: "on", awardedAt: "2027-01-10T00:00",
  });
});
