// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement, type FunctionComponent } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { actions, toast, push, dnd } = vi.hoisted(() => ({
  actions: Object.fromEntries(
    "reorderActionButtons reorderAwards reorderBanners reorderProductCategories reorderEvents reorderLocations reorderMedia reorderMenuProducts"
      .split(" ")
      .map((name) => [name, vi.fn()]),
  ),
  toast: { error: vi.fn(), success: vi.fn() },
  push: vi.fn(),
  dnd: { drop: null as unknown as (event: { active: { id: string }; over: { id: string } | null }) => void },
}));
vi.mock("@/app/actions/content", () => actions);
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
// jsdom no calcula posiciones: el test suelta la tarjeta con el mismo evento que envía dnd-kit.
vi.mock("@dnd-kit/core", async (original) => {
  const core = await original<typeof import("@dnd-kit/core")>();
  return {
    ...core,
    DndContext: (props: React.ComponentProps<typeof core.DndContext>) => {
      dnd.drop = props.onDragEnd as never;
      return <core.DndContext {...props} />;
    },
  };
});

import { ActionButtonsReorderClient } from "./action-buttons-reorder-client";
import { AwardsReorderClient } from "./awards-reorder-client";
import { BannersReorderClient } from "./banners-reorder-client";
import { CategoriesReorderClient } from "./categories-reorder-client";
import { EventsReorderClient } from "./events-reorder-client";
import { LocationsReorderClient } from "./locations-reorder-client";
import { MediaReorderClient } from "./media-reorder-client";
import { ProductsReorderClient } from "./products-reorder-client";

const user = userEvent.setup({ delay: null });
const image = "https://cdn.test/foto.png";
const dates = { createdAt: "2027-01-02T12:00:00Z", startDate: "2027-01-02T12:00:00Z" };

/** Pantalla, acción, sección a la que vuelve, dos registros y el texto que muestra cada uno. */
const CLIENTS: [string, FunctionComponent<never>, string, string, object, object, string, string][] = [
  ["botones", ActionButtonsReorderClient, "reorderActionButtons", "action-buttons", { type: "INSTAGRAM", value: "https://ig.test", isPublished: true }, { type: "FACEBOOK", value: "https://fb.test" }, "Instagram", "Facebook"],
  ["logros", AwardsReorderClient, "reorderAwards", "awards", { title: "Oro", sourceName: "Guía", imageUrl: image, isPublished: true, isFeatured: true }, { title: "Plata" }, "Oro", "Plata"],
  ["banners", BannersReorderClient, "reorderBanners", "banners", { title: "Verano", imageUrl: image, isPublished: true }, { title: "Invierno" }, "Verano", "Invierno"],
  ["categorías", CategoriesReorderClient, "reorderProductCategories", "categories", { name: "Frías", catalogKind: "MENU_ITEM", menuSection: "DRINKS", isPublished: true }, { name: "Tazas", catalogKind: "MERCHANDISE" }, "Frías", "Tazas"],
  ["eventos", EventsReorderClient, "reorderEvents", "events", { title: "Jazz", imageUrl: image, status: "ACTIVE", isPublished: true, isFeatured: true }, { title: "Cata", status: "CANCELLED" }, "Jazz", "Cata"],
  ["ubicaciones", LocationsReorderClient, "reorderLocations", "locations", { title: "Centro", fullAddress: "Zona 1", imageUrl: image, isPublished: true }, { title: "Norte", fullAddress: "Zona 18" }, "Centro", "Norte"],
  ["medios", MediaReorderClient, "reorderMedia", "media", { type: "IMAGE", value: image, isPublic: true }, { type: "VIDEO", value: "https://video.test" }, "Imagen", "Video"],
  ["productos", ProductsReorderClient, "reorderMenuProducts", "products", { name: "Latte", type: "MENU_ITEM", category: { id: "c", name: "Calientes" }, imageUrl: image, isPublished: true }, { name: "Taza", type: "MERCHANDISE" }, "Latte", "Taza"],
];

const cards = () => screen.getAllByRole("button", { name: "Arrastrar elemento" }).map((handle) => handle.parentElement?.textContent ?? "");
const save = () => screen.getByRole<HTMLButtonElement>("button", { name: "Guardar orden" });

beforeEach(() => {
  vi.clearAllMocks();
});

describe.each(CLIENTS)("ordenar %s", (_name, Client, action, section, first, second, firstText, secondText) => {
  const items = [
    { id: "a", sortOrder: 0, ...dates, ...first },
    { id: "b", sortOrder: 1, ...dates, ...second },
  ];
/**Espera a que la lista reponga sus registros al montarse; si no, desharía el movimiento por su cuenta. */
  const show = async (list: object[] = items) => {
    render(createElement(Client as FunctionComponent<{ items: object[]; projectId: string }>, { items: list, projectId: "p1" }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
  };
  const swap = () => act(() => dnd.drop({ active: { id: "b" }, over: { id: "a" } }));

  it("guarda las posiciones nuevas y vuelve al listado", async () => {
    actions[action].mockResolvedValue({ status: "success", data: null });
    await show();
    expect(cards()[0]).toContain(firstText);
    expect(cards()[1]).toContain(secondText);
    expect(save().disabled).toBe(true);

    swap();
    expect(cards()[0]).toContain(secondText);
    await user.click(save());

    expect(actions[action]).toHaveBeenCalledExactlyOnceWith("p1", [
      { id: "b", sortOrder: 0 },
      { id: "a", sortOrder: 1 },
    ]);
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/dashboard/projects/p1/${section}`));
    expect(toast.success).toHaveBeenCalledOnce();
    await waitFor(() => expect(save().disabled).toBe(true));
  });

  it("recupera el orden guardado si la API falla", async () => {
    actions[action].mockResolvedValue({ status: "error", errors: [] });
    await show();
    swap();
    expect(cards()[0]).toContain(secondText);
    await user.click(save());
    await waitFor(() => expect(cards()[0]).toContain(firstText));
    expect(toast.error).toHaveBeenCalledWith("No se pudo guardar el orden", expect.anything());
    expect(push).not.toHaveBeenCalled();
  });

  it("avisa de que no hay nada que ordenar", async () => {
    await show([]);
    expect(screen.getByText(/^No hay .* para ordenar\.$/)).toBeTruthy();
  });
});

it("soltar fuera o en el mismo sitio no cambia nada", () => {
  render(<MediaReorderClient items={[{ id: "a", type: "IMAGE", value: image }, { id: "b", type: "VIDEO", value: "x" }] as never} projectId="p1" />);
  act(() => dnd.drop({ active: { id: "a" }, over: null }));
  act(() => dnd.drop({ active: { id: "a" }, over: { id: "a" } }));
  act(() => dnd.drop({ active: { id: "a" }, over: { id: "otro" } }));
  expect(save().disabled).toBe(true);
});
