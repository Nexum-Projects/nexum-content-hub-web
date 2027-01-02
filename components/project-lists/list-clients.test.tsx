// @vitest-environment jsdom
import { act, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { redirect } from "next/navigation";
import { Component, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { actions, deletions, toast, router, nav } = vi.hoisted(() => {
  const mocks = (names: string) => Object.fromEntries(names.split(" ").map((name) => [name, vi.fn()]));
  return {
    actions: mocks(
      "createActionButton updateActionButton publishActionButton unpublishActionButton deactivateActionButton " +
        "createOpeningHour updateOpeningHour publishOpeningHour unpublishOpeningHour deactivateOpeningHour " +
        "createLocationFromForm updateLocationFromForm publishLocation unpublishLocation deactivateLocation " +
        "publishMedia unpublishMedia deactivateMedia createMediaFromForm",
    ),
    deletions: mocks(
      "deleteAward deleteBanner deleteEvent deleteMenuProduct deleteProductCategory deleteUser deleteProjectMember",
    ),
    toast: { error: vi.fn(), success: vi.fn() },
    router: { replace: vi.fn(), refresh: vi.fn() },
    nav: { params: new URLSearchParams() },
  };
});
vi.mock("@/app/actions/content", () => actions);
vi.mock("@/app/actions/content/delete-entities", () => deletions);
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  usePathname: () => "/",
  useRouter: () => router,
  useSearchParams: () => nav.params,
}));
vi.mock("@/components/content/content-form-controls", () => ({
  ContentImageUpload: ({ onChange, onValidationError }: Record<string, (value: unknown) => void>) => (
    <>
      <button type="button" onClick={() => onChange(new File(["x"], "foto.png", { type: "image/png" }))}>Elegir foto</button>
      <button type="button" onClick={() => onValidationError("Muy grande")}>Foto mala</button>
      <button type="button" onClick={() => onChange(undefined)}>Quitar foto</button>
    </>
  ),
  FieldError: ({ message }: { message?: string }) => message ?? null,
  RichTextEditor: ({ onChange, value }: { onChange: (value: string) => void; value: string }) => (
    <input aria-label="Descripción" onChange={(event) => onChange(event.target.value)} value={value} />
  ),
}));
vi.mock("@/components/events/event-location-picker", () => ({
  EventLocationPicker: ({ onChange }: { onChange: (value: unknown) => void }) => (
    <button onClick={() => onChange({ latitude: 14.5, longitude: -90.5, fullAddress: "Zona 1" })}>Elegir lugar</button>
  ),
}));

import { AssignProjectMemberDialog } from "@/components/project-members/assign-project-member-dialog";
import { ProjectMembersListClient } from "@/components/project-members/project-members-list-client";
import { AdminUsersListClient } from "@/components/resource-lists/admin-users-list-client";

import { ActionButtonsListClient } from "./action-buttons-list-client";
import { AwardsListClient } from "./awards-list-client";
import { BannersListClient } from "./banners-list-client";
import { CategoriesListClient } from "./categories-list-client";
import { EventsListClient } from "./events-list-client";
import { LocationsListClient } from "./locations-list-client";
import { MediaCreateDialog } from "./media-create-dialog";
import { MediaListClient } from "./media-list-client";
import { OpeningHoursListClient } from "./opening-hours-list-client";
import { ProductsListClient } from "./products-list-client";

configure({ defaultHidden: true });

const user = userEvent.setup({ delay: null, pointerEventsCheck: 0 });
const button = (name: string | RegExp) => screen.getAllByRole("button", { name })[0];
const click = async (name: string | RegExp) => user.click((await screen.findAllByRole("button", { name }))[0]);
const choose = async (trigger: HTMLElement, option: string) => {
  trigger.focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("option", { name: option }));
};
const menu = async (item: string, index = 0) => {
  await user.click(screen.getAllByRole("button", { name: "Abrir menú" })[index]);
  await user.click(await screen.findByRole("menuitem", { name: item }));
};
const rawVisited = (): string => router.replace.mock.lastCall?.[0] ?? "";
/** Última dirección pedida, con los parámetros en orden alfabético. */
const visited = () => {
  const [path, params] = rawVisited().split("?");
  return `${path}?${decodeURIComponent(params).split("&").sort().join("&")}`;
};
const open = (params: string) => (nav.params = new URLSearchParams(params));

const meta = (totalObjects: number) => ({
  page: 1,
  limit: 10,
  totalObjects,
  totalPages: 3,
  hasPreviousPage: false,
  hasNextPage: true,
});
const dates = { createdAt: "2027-01-02T12:00:00Z", updatedAt: "2027-01-03T12:00:00Z" };
const props = { projectId: "p1", createHref: "/nuevo", meta: meta(25) };
const failure = (title?: string) => ({ status: "error", errors: title ? [{ title, message: "Detalle" }] : [] });

const categories = [
  { id: "c1", name: "Calientes", slug: "calientes", catalogKind: "MENU_ITEM", menuSection: "DRINKS", isPublished: true, ...dates },
] as never[];
const products = [
  { id: "a", name: "Latte", slug: "latte", type: "MENU_ITEM", priceCents: 2500, categoryId: "c1", isFeatured: true, isPublished: true, measurementValue: 12, measurementUnit: "GRAMS", imageUrl: "/latte.png", ...dates },
  { id: "b", name: "Taza", slug: "", description: "<p>De <b>barro</b></p>", type: "MERCHANDISE", priceCents: 9000, ...dates },
  { id: "c", name: "Vaso", type: "MERCHANDISE", priceCents: 1000, ...dates },
] as never[];
const events = [
  { id: "a", title: "Jazz", startDate: dates.createdAt, endDate: dates.updatedAt, status: "ACTIVE", isFeatured: true, isPublished: true, location: { fullAddress: "Zona 1" }, imageUrl: "/jazz.png", ...dates },
  { id: "b", title: "Cata", startDate: dates.createdAt, endDate: " ", status: "CANCELLED", description: "<i>Café</i>", ...dates },
] as never[];
const awards = [
  { id: "a", title: "Mejor café", sourceName: "Guía", awardedAt: "2026-05-01", isFeatured: true, isPublished: true, imageUrl: "/a.png", ...dates },
  { id: "b", title: "Mención", description: "<p>Plata</p>", ...dates },
] as never[];
const banners = [
  { id: "a", title: "Verano", description: `<p>${"texto ".repeat(30)}</p>`, isPublished: true, imageUrl: "/b.png", buttons: [{ variant: "OUTLINE", sortOrder: 2 }, { variant: "PRIMARY", sortOrder: 1 }], ...dates },
  { id: "b", title: "Invierno", buttons: [], ...dates },
] as never[];
const buttons = [
  { id: "a", type: "WHATSAPP", value: "https://wa.me/1", isPublished: true, sortOrder: 4, ...dates },
  { id: "b", type: "EMAIL", value: "a@b.co", isPublished: false, ...dates },
] as never[];
const hours = [
  { id: "a", day: "MONDAY", startTime: "08:00:00", endTime: "17:00:00", isPublished: true },
  { id: "b", day: "SUNDAY", isPublished: false },
] as never[];
const locations = [
  { id: "a", title: "Centro", description: "<p>Sede</p>", latitude: "14.6", longitude: "-90.5", fullAddress: "6a avenida", isPublished: true, imageUrl: "/l.png", ...dates },
  { id: "b", title: "Sur", latitude: 14.1, longitude: -90.1, isPublished: false, ...dates },
] as never[];
const media = [
  { id: "a", type: "IMAGE", value: "/m.png", isPublic: true, ...dates },
  { id: "b", type: "VIDEO", value: "https://video.test/1", isPublic: false, ...dates },
] as never[];
const users = [
  { id: "a", name: "Zoe", email: "a@cafe.test", platformRole: "USER", isActive: true, emailVerifiedAt: dates.createdAt, createdAt: "2026-01-01", avatarUrl: "/z.png" },
  { id: "b", name: "ana", email: "z@cafe.test", platformRole: "SUPER_ADMIN", isActive: false, createdAt: "2026-03-01" },
  { id: "c", name: "Beto", email: "b@cafe.test", platformRole: "USER", createdAt: "2026-02-01" },
] as never[];
const rows = [
  { member: { id: "m1", userId: "u1", role: "OWNER", isActive: true, createdAt: "2026-01-01" }, user: users[0] },
  { member: { id: "m2", userId: "u2", role: "MARKETING", isActive: false, createdAt: "2026-03-01" }, user: users[1] },
  { member: { id: "m3", userId: "1234567890", role: "ADMIN", createdAt: "2026-02-01" }, user: null },
  { member: { id: "m4", role: "ADMIN" }, user: null },
] as never[];

const LISTS = {
  awards: (extra = {}) => <AwardsListClient {...props} awards={awards} {...extra} />,
  banners: (extra = {}) => <BannersListClient {...props} banners={banners} {...extra} />,
  events: (extra = {}) => <EventsListClient {...props} events={events} {...extra} />,
  products: (extra = {}) => <ProductsListClient {...props} categories={categories} products={products} {...extra} />,
  categories: (extra = {}) => <CategoriesListClient {...props} categories={categories} {...extra} />,
  "action-buttons": (extra = {}) => <ActionButtonsListClient {...props} buttons={buttons} {...extra} />,
  "opening-hours": (extra = {}) => <OpeningHoursListClient {...props} hours={hours} {...extra} />,
  locations: (extra = {}) => <LocationsListClient {...props} locations={locations} {...extra} />,
  media: (extra = {}) => <MediaListClient {...props} media={media} {...extra} />,
  members: () => <ProjectMembersListClient projectId="p1" rows={rows} />,
};
type ListName = keyof typeof LISTS;

beforeEach(() => {
  vi.clearAllMocks();
  open("");
  for (const mock of [...Object.values(actions), ...Object.values(deletions)]) mock.mockResolvedValue({ status: "success" });
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
});

describe("búsqueda, filtros y orden", () => {
  it.each<[ListName, string, string, string]>([
    ["awards", "Vista", "Destacados", "award=featured"],
    ["banners", "Estado", "Publicado", "pub=published"],
    ["events", "Calendario", "Próximos", "when=upcoming"],
    ["products", "Categoría de menú", "Calientes", "pcat=c1"],
    ["categories", "Catálogo", "Mercancía", "ptype=MERCHANDISE"],
    ["action-buttons", "Tipo", "WhatsApp", "atype=WHATSAPP"],
    ["opening-hours", "Día", "Lunes", "day=MONDAY"],
    ["locations", "Publicación", "Borrador", "pub=draft"],
    ["media", "Tipo", "Videos", "mtype=VIDEO"],
    ["members", "Estado", "Inactivo", "mstatus=inactive"],
  ])("%s: filtra por %s, vuelve a la página 1 y limpia los filtros", async (name, label, option, param) => {
    open("page=3&limit=20");
    const { rerender } = render(LISTS[name]());
    await click(/^Filtros/);
    const dialog = await screen.findByRole("dialog");
    const field = within(dialog).getByRole("combobox", { name: label });
    await choose(field, option);
    expect(visited()).toBe(`/dashboard/projects/p1/${name}?${["limit=20", "page=1", param].sort().join("&")}`);

    open(param);
    rerender(LISTS[name]());
    expect(button(/^Filtros/).textContent).toBe("Filtros1");
    await choose(field, /categoría/i.test(label) ? "Todas" : "Todos");
    expect(visited()).toBe(`/dashboard/projects/p1/${name}?page=1`);
    await click("Limpiar filtros");
    expect(visited()).toBe(`/dashboard/projects/p1/${name}?page=1`);
  });

  it.each(Object.keys(LISTS).filter((name) => name !== "opening-hours") as ListName[])(
    "%s: busca al dejar de escribir",
    async (name) => {
      const { rerender } = render(LISTS[name]());
      const input = screen.getByPlaceholderText(/^Buscar/) as HTMLInputElement;
      await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
      fireEvent.change(input, { target: { value: "  " } });
      fireEvent.change(input, { target: { value: "café " } });
      expect(router.replace).not.toHaveBeenCalled();
      await waitFor(() => expect(visited()).toBe(`/dashboard/projects/p1/${name}?page=1&query=café+`));
      expect(router.replace).toHaveBeenCalledTimes(1);

      open("query=café");
      input.blur();
      rerender(LISTS[name]());
      await waitFor(() => expect(input.value).toBe("café"));
      expect(document.activeElement).toBe(input);
      fireEvent.change(input, { target: { value: "" } });
      await waitFor(() => expect(visited()).toBe(`/dashboard/projects/p1/${name}?page=1`));
    },
  );

  it.each<[ListName, string, string]>([
    ["awards", "Título", "title"],
    ["banners", "Creación", "createdAt"],
    ["events", "Fecha de inicio", "startDate"],
    ["products", "Precio", "priceCents"],
    ["categories", "Actualizado", "updatedAt"],
    ["action-buttons", "Valor", "value"],
    ["opening-hours", "Inicio", "startTime"],
    ["locations", "Dirección", "fullAddress"],
    ["members", "Correo", "email"],
  ])("%s: ordena por %s en los dos sentidos", async (name, label, field) => {
    const { rerender } = render(LISTS[name]());
    await click(label);
    expect(visited()).toContain(`order=ASC&orderBy=${field}&`);
    open(`orderBy=${field}&order=ASC&page=2`);
    rerender(LISTS[name]());
    await click(label);
    expect(visited()).toBe(`/dashboard/projects/p1/${name}?order=DESC&orderBy=${field}&page=1`);
  });

  it("conserva el orden de los parámetros y deja la página al final si no estaba", async () => {
    open("pub=draft");
    const { rerender } = render(LISTS.awards());
    await click("Título");
    expect(rawVisited()).toBe("/dashboard/projects/p1/awards?pub=draft&orderBy=title&order=ASC&page=1");
    open("page=3&pub=draft");
    rerender(LISTS.awards());
    await click("Título");
    expect(rawVisited()).toBe("/dashboard/projects/p1/awards?page=1&pub=draft&orderBy=title&order=ASC");
  });

  it("media: ordena desde la tabla y abre la galería", async () => {
    render(LISTS.media({ media: [...media, { ...(media[0] as object), id: "c" }] }));
    await click("Ver");
    expect(await screen.findByText("1 de 3")).toBeTruthy();
    await click("Archivo siguiente");
    expect(screen.getByText("2 de 3")).toBeTruthy();
    await click("Archivo anterior");
    expect(screen.getByText("1 de 3")).toBeTruthy();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("tab", { name: "Tabla" }));
    await click("Tipo");
    expect(visited()).toContain("order=ASC&orderBy=type");
  });

  it("cambia de página y de cantidad de filas", async () => {
    open("page=1&pub=draft");
    render(LISTS.banners());
    await click("Siguiente");
    expect(visited()).toBe("/dashboard/projects/p1/banners?page=2&pub=draft");
    await choose(screen.getByRole("combobox", { name: "Filas por página" }), "50");
    expect(visited()).toBe("/dashboard/projects/p1/banners?limit=50&page=1&pub=draft");
  });
});

describe("listas vacías y errores", () => {
  it.each<[ListName, string]>([
    ["awards", "Crear primer logro"],
    ["banners", "Crear primer banner"],
    ["events", "Crear primer evento"],
    ["products", "Crear primer producto"],
    ["categories", "Crear primera categoría"],
  ])("%s: invita a crear el primer registro solo si no hay filtros", (name, label) => {
    const empty = { meta: meta(0), [name]: [] };
    const { rerender } = render(LISTS[name](empty));
    expect(screen.getByRole("link", { name: label }).getAttribute("href")).toBe("/nuevo");
    open("pub=draft");
    rerender(LISTS[name](empty));
    expect(screen.queryByText(label)).toBeNull();
    expect(screen.getAllByText(/resultados/).length).toBeGreaterThan(0);
    open("");
    rerender(LISTS[name]({ ...empty, listError: "No se pudo cargar" }));
    expect(screen.getByText("No se pudo cargar")).toBeTruthy();
  });

  it("los demás listados vacíos conservan su tabla", () => {
    render(LISTS["action-buttons"]({ buttons: [] }));
    render(LISTS["opening-hours"]({ hours: [] }));
    render(LISTS.locations({ locations: [] }));
    expect(screen.getAllByText("Sin resultados.")).toHaveLength(3);
    render(LISTS.media({ media: [], meta: meta(0) }));
    expect(screen.getByText("Aún no hay medios")).toBeTruthy();
  });
});

describe("contenido", () => {
  const text = () => document.body.textContent?.replaceAll("\u00a0", " ");

  it("productos: muestra categoría, medida, precio y detalle", async () => {
    render(LISTS.products());
    expect(text()).toContain("Calientes");
    expect(text()).toContain("12 g");
    expect(text()).toContain("Q 25.00");
    expect(screen.getAllByText("De barro", { collapseWhitespace: true }).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Sin detalle").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("tab", { name: "Tarjetas" }));
    expect(document.querySelector('img[src="/latte.png"]')).toBeTruthy();
    expect(text()).toContain("Q 90.00");
  });

  it("banners: recorta la descripción y ordena los botones", () => {
    render(LISTS.banners());
    expect(screen.getAllByText(/^texto .*…$/)[0].textContent).toHaveLength(91);
    expect(screen.getAllByText("Sin descripción").length).toBeGreaterThan(0);
    expect(text()).toMatch(/Botones: Principal · /);
  });

  it("eventos: indica cuándo no hay fecha de fin", async () => {
    render(LISTS.events());
    expect(screen.getAllByText("Zona 1").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Cancelado").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("tab", { name: "Tarjetas" }));
    expect(text()).toContain("Fecha de fin: —");
  });
});

describe("acciones", () => {
  it.each<[ListName, string, string[]]>([
    ["awards", "deleteAward", ["p1", "a"]],
    ["banners", "deleteBanner", ["p1", "a"]],
    ["events", "deleteEvent", ["p1", "a"]],
    ["products", "deleteMenuProduct", ["p1", "a"]],
    ["categories", "deleteProductCategory", ["p1", "c1"]],
    ["members", "deleteProjectMember", ["p1", "m3"]],
  ])("%s: elimina tras confirmar y avisa si falla", async (name, action, args) => {
    render(LISTS[name]());
    const confirm = async () => {
      await menu("Eliminar");
      const dialog = await screen.findByRole("alertdialog");
      await user.click(within(dialog).getAllByRole("button").at(-1) as HTMLElement);
    };
    await confirm();
    expect(deletions[action]).toHaveBeenCalledWith(...args);
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    deletions[action].mockResolvedValue(failure("Error"));
    await confirm();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Detalle"));
  });

  it.each<[ListName, string, string, string]>([
    ["action-buttons", "ActionButton", "Botón", "desactivado"],
    ["opening-hours", "OpeningHour", "Horario", "desactivado"],
    ["locations", "Location", "Ubicación", "desactivada"],
    ["media", "Media", "Medio", "desactivado"],
  ])("%s: publica, despublica y desactiva", async (name, entity, label, done) => {
    render(LISTS[name]());
    const published = done.replace("desactivad", "publicad");
    await menu("Despublicar");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(`${label} des${published}`));
    expect(actions[`unpublish${entity}`]).toHaveBeenCalledWith("p1", "a");
    await menu("Publicar", 1);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(`${label} ${published}`));
    expect(actions[`publish${entity}`]).toHaveBeenCalledWith("p1", "b");

    actions[`deactivate${entity}`].mockResolvedValueOnce(failure("Error"));
    for (const outcome of ["error", "success"] as const) {
      await menu("Desactivar");
      if (name !== "opening-hours") {
        await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Desactivar" }));
      }
      await waitFor(() => expect(toast[outcome].mock.lastCall?.[0]).toBe(outcome === "error" ? "Error" : `${label} ${done}`));
    }
    expect(actions[`deactivate${entity}`]).toHaveBeenCalledWith("p1", "a");
  });

  it("botones: crea y edita", async () => {
    render(LISTS["action-buttons"]());
    await click("Nuevo botón");
    await click("Guardar");
    expect(toast.error).toHaveBeenCalledWith("Ingresa el valor del botón.");
    expect(screen.getByRole("combobox", { name: "Tipo" })).toBeTruthy();
    await user.type(screen.getByLabelText("Valor"), " https://cafe.test ");
    await user.click(screen.getByRole("switch", { name: "Publicado" }));
    actions.createActionButton.mockResolvedValueOnce(failure());
    await click("Guardar");
    await waitFor(() => expect(toast.error.mock.lastCall?.[0]).toBe("No se pudo guardar"));
    await click("Guardar");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Botón creado"));
    expect(actions.createActionButton.mock.lastCall?.[1]).toMatchObject({
      value: "https://cafe.test",
      isActive: true,
      isPublished: true,
      sortOrder: 0,
    });
    await menu("Editar");
    await click("Guardar");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Botón actualizado"));
    expect(actions.updateActionButton.mock.lastCall).toEqual([
      "p1",
      "a",
      { type: "WHATSAPP", value: "https://wa.me/1", isActive: true, isPublished: true, sortOrder: 4 },
    ]);
  });

  it("horarios: valida las horas, crea y edita", async () => {
    render(LISTS["opening-hours"]());
    await click("Nuevo horario");
    expect(screen.getByRole("combobox", { name: "Día" })).toBeTruthy();
    const start = screen.getByLabelText("Hora de inicio");
    const end = screen.getByLabelText("Hora de fin");
    fireEvent.change(start, { target: { value: "" } });
    await click("Guardar");
    expect(toast.error).toHaveBeenLastCalledWith("Define hora de inicio y fin.");
    fireEvent.change(start, { target: { value: "19:00" } });
    await click("Guardar");
    expect(toast.error).toHaveBeenLastCalledWith("La hora de fin debe ser posterior al inicio.");
    fireEvent.change(end, { target: { value: "20:00" } });
    await user.click(screen.getByRole("switch", { name: "Publicado" }));
    await click("Guardar");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Horario creado"));
    expect(actions.createOpeningHour.mock.lastCall).toEqual([
      "p1",
      { day: "MONDAY", startTime: "19:00:00", endTime: "20:00:00", isActive: true, isPublished: true },
    ]);
    await menu("Editar");
    await click("Guardar");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Horario actualizado"));
    expect(actions.updateOpeningHour.mock.lastCall?.slice(0, 2)).toEqual(["p1", "a"]);
  });

  it("ubicaciones: valida y crea", async () => {
    render(LISTS.locations());
    await click("Nueva ubicación");
    await click("Foto mala");
    expect(toast.error).toHaveBeenCalledWith("Imagen no válida", { description: "Muy grande" });
    await click("Quitar foto");
    await click("Crear ubicación");
    expect(document.body.textContent).toContain("Ingresa un título.");
    expect(document.body.textContent).toContain("Selecciona la ubicación en el mapa.");
    expect(actions.createLocationFromForm).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Título"), " Norte ");
    await user.type(screen.getByLabelText("Descripción"), "Sede");
    await click("Elegir lugar");
    await click("Elegir foto");
    await user.click(screen.getByRole("switch", { name: "Publicado" }));
    await click("Crear ubicación");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Ubicación creada"));
    const data = Object.fromEntries(actions.createLocationFromForm.mock.lastCall?.[1]);
    expect(data).toMatchObject({
      title: "Norte",
      description: "Sede",
      latitude: "14.5",
      longitude: "-90.5",
      fullAddress: "Zona 1",
      isPublished: "on",
    });
    expect(data.imageFile.name).toBe("foto.png");
  });

  it("ubicaciones: `edit` abre el formulario, que puede quitar la imagen", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    open("edit=a");
    render(LISTS.locations());
    await click("Eliminar imagen actual");
    actions.updateLocationFromForm.mockRejectedValueOnce(new Error("Failed to fetch"));
    await click("Guardar cambios");
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("No se pudo guardar la ubicación", {
        description: "No hubo conexión con el servidor. Revisa tu red e intenta de nuevo.",
      }),
    );
    await click("Guardar cambios");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Ubicación actualizada"));
    const [projectId, id, data] = actions.updateLocationFromForm.mock.lastCall ?? [];
    expect([projectId, id]).toEqual(["p1", "a"]);
    expect(Object.fromEntries(data)).toMatchObject({ title: "Centro", previousImageUrl: "/l.png", removeImage: "on" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("sesión caducada", () => {
  /** La redirección de Next llega como un error que debe salir del componente para que el router la siga. */
  class Boundary extends Component<{ children: ReactNode }> {
    state = { digest: "" };
    static getDerivedStateFromError = (error: { digest?: string }) => ({ digest: error.digest ?? "sin redirección" });
    render = () => this.state.digest || this.props.children;
  }
  const expired = () => redirect("/logout?reason=session-expired");

  it.each<[string, () => Promise<void>]>([
    [
      "ubicación",
      async () => {
        open("edit=a");
        actions.updateLocationFromForm.mockImplementation(async () => expired());
        render(<Boundary>{LISTS.locations()}</Boundary>);
        await click("Guardar cambios");
      },
    ],
    [
      "medio",
      async () => {
        actions.createMediaFromForm.mockImplementation(async () => expired());
        render(<Boundary><MediaCreateDialog projectId="p1" /></Boundary>);
        await click("Nuevo medio");
        expect(screen.getByRole("combobox", { name: "Tipo de medio" })).toBeTruthy();
        expect(screen.getByRole("switch", { name: "Publicado" })).toBeTruthy();
        await click("Elegir foto");
        await click("Crear medio");
      },
    ],
  ])("al guardar %s lleva al inicio de sesión sin mostrar un error", async (_name, save) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await save();
    expect(await screen.findByText(/^NEXT_REDIRECT;.*\/logout\?reason=session-expired/)).toBeTruthy();
    expect(toast.error).not.toHaveBeenCalled();
  });
});

it("asignar miembro: los selectores tienen nombre", async () => {
  render(<AssignProjectMemberDialog candidates={users} projectId="p1" usersLoaded />);
  await click("Asignar miembro");
  expect(screen.getByRole("combobox", { name: "Usuario" })).toBeTruthy();
  expect(screen.getByRole("combobox", { name: "Rol en el proyecto" })).toBeTruthy();
});

describe("usuarios y miembros", () => {
  const names = () => [...document.querySelectorAll("tbody .gap-3 > .font-medium")].map((node) => node.textContent);

  it.each([
    ["", ["ana", "Beto", "Zoe"]],
    ["order=DESC", ["Zoe", "Beto", "ana"]],
    ["orderBy=email", ["Zoe", "Beto", "ana"]],
    ["orderBy=createdAt", ["Zoe", "Beto", "ana"]],
    ["orderBy=emailVerifiedAt&order=DESC", ["Zoe", "ana", "Beto"]],
    ["orderBy=isActive", ["ana", "Zoe", "Beto"]],
    ["orderBy=otro", ["ana", "Beto", "Zoe"]],
    ["urole=USER", ["Beto", "Zoe"]],
    ["ustatus=active", ["Beto", "Zoe"]],
    ["ustatus=inactive", ["ana"]],
    ["ustatus=otro", ["ana", "Beto", "Zoe"]],
    ["query=Z@", ["ana"]],
    ["query=nadie", []],
    ["page=9", ["ana", "Beto", "Zoe"]],
  ])("usuarios con «%s»", (params, expected) => {
    open(params);
    render(<AdminUsersListClient users={users} />);
    expect(names()).toEqual(expected);
  });

  it.each([
    ["", ["—", "ana", "Usuario 12345678…", "Zoe"]],
    ["mrole=OWNER", ["Zoe"]],
    ["mstatus=inactive", ["ana"]],
    ["query=12345", ["Usuario 12345678…"]],
    ["orderBy=createdAt&order=DESC", ["ana", "Usuario 12345678…", "Zoe", "—"]],
  ])("miembros con «%s»", (params, expected) => {
    open(params);
    render(LISTS.members());
    expect(names().sort()).toEqual([...expected].sort());
  });

  it("pagina en el navegador y desactiva usuarios", async () => {
    open("page=2&limit=10");
    const many = Array.from({ length: 12 }, (_, index) => ({
      ...(users[0] as object),
      id: `u${index}`,
      name: `N${String(index).padStart(2, "0")}`,
    })) as never[];
    render(<AdminUsersListClient users={many} />);
    expect(names()).toEqual(["N10", "N11"]);
    expect(screen.getByText("Página 2 / 2")).toBeTruthy();
    await menu("Eliminar");
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Desactivar" }));
    expect(deletions.deleteUser).toHaveBeenCalledWith("u10");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Usuario desactivado correctamente."));
  });
});
