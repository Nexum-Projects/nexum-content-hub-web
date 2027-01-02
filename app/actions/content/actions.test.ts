import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { api, revalidatePath, getSession } = vi.hoisted(() => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  revalidatePath: vi.fn(),
  getSession: vi.fn(),
}));
vi.mock("@/app/actions/baseAxios", () => ({ default: api }));
vi.mock("@/app/actions/auth/getSession", () => ({ default: getSession }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
  unstable_rethrow: vi.fn(),
}));

import * as actions from ".";
import * as permissions from "./permissions";
import * as plans from "./plans";
import { verifyUserEmail } from "./verify-user-email";

const P = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const U = "3f2504e0-4f89-41d3-9a0c-0305e82c3302";
const base = `/admin/projects/${P}`;
const panel = `/dashboard/projects/${P}`;
const meta = { page: 1, limit: 10, totalObjects: 1, totalPages: 1, hasPreviousPage: false, hasNextPage: false };
const revalidated = () => revalidatePath.mock.calls.map(([path]) => path);

function apiError(status: number, message: string) {
  const response = { status, data: { message, statusCode: status }, statusText: "", headers: {}, config: { headers: new AxiosHeaders() } };
  return new AxiosError("Request failed", "ERR", undefined, undefined, response as AxiosResponse);
}

function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.append(key, value));
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  getSession.mockResolvedValue({ platformRole: "SUPER_ADMIN" });
  for (const method of Object.values(api)) {
    method.mockResolvedValue({ status: 200, data: { data: { id: "x1" } } });
  }
});

type Method = keyof typeof api;
type Action = () => Promise<unknown>;

/** Acción, petición que debe enviar y rutas que debe refrescar. */
const MUTATIONS: [string, Action, Method, unknown[], string[]][] = [
  ...(
    [
      ["reorderProductCategories", "product-categories", "categories"],
      ["reorderMenuProducts", "menu-products", "products"],
      ["reorderEvents", "events", "events"],
      ["reorderAwards", "awards", "awards"],
      ["reorderBanners", "banners", "banners"],
      ["reorderMedia", "media", "media"],
      ["reorderActionButtons", "action-buttons", "action-buttons"],
      ["reorderLocations", "locations", "locations"],
    ] as const
  ).map(([name, resource, section]): [string, Action, Method, unknown[], string[]] => [
    name,
    () => actions[name](P, [{ id: "a", sortOrder: 0 }]),
    "put",
    [`${base}/${resource}/reorder`, { items: [{ id: "a", sortOrder: 0 }] }],
    [`${panel}/${section}`, `${panel}/${section}/order`],
  ]),
  ["createActionButton", () => actions.createActionButton(P, { type: "X", value: "v" }), "post", [`${base}/action-buttons`, { type: "X", value: "v" }], [`${panel}/action-buttons`, `${panel}/action-buttons/order`]],
  ["updateActionButton", () => actions.updateActionButton(P, "b", { type: "X", value: "v" }), "put", [`${base}/action-buttons/b`, { type: "X", value: "v" }], [`${panel}/action-buttons`, `${panel}/action-buttons/order`, `${panel}/action-buttons/b`]],
  ["publishActionButton", () => actions.publishActionButton(P, "b"), "put", [`${base}/action-buttons/b/publish`], [`${panel}/action-buttons`, `${panel}/action-buttons/order`, `${panel}/action-buttons/b`]],
  ["unpublishActionButton", () => actions.unpublishActionButton(P, "b"), "put", [`${base}/action-buttons/b/unpublish`], [`${panel}/action-buttons`, `${panel}/action-buttons/order`, `${panel}/action-buttons/b`]],
  ["deactivateActionButton", () => actions.deactivateActionButton(P, "b"), "delete", [`${base}/action-buttons/b`], [`${panel}/action-buttons`, `${panel}/action-buttons/order`, `${panel}/action-buttons/b`]],
  ["createOpeningHour", () => actions.createOpeningHour(P, { day: "MONDAY", startTime: "08:00", endTime: "17:00" }), "post", [`${base}/opening-hours`, { day: "MONDAY", startTime: "08:00", endTime: "17:00" }], [`${panel}/opening-hours`]],
  ["updateOpeningHour", () => actions.updateOpeningHour(P, "h", { day: "MONDAY", startTime: "08:00", endTime: "17:00" }), "put", [`${base}/opening-hours/h`, { day: "MONDAY", startTime: "08:00", endTime: "17:00" }], [`${panel}/opening-hours`, `${panel}/opening-hours/h`]],
  ["publishOpeningHour", () => actions.publishOpeningHour(P, "h"), "put", [`${base}/opening-hours/h/publish`], [`${panel}/opening-hours`, `${panel}/opening-hours/h`]],
  ["unpublishOpeningHour", () => actions.unpublishOpeningHour(P, "h"), "put", [`${base}/opening-hours/h/unpublish`], [`${panel}/opening-hours`, `${panel}/opening-hours/h`]],
  ["deactivateOpeningHour", () => actions.deactivateOpeningHour(P, "h"), "delete", [`${base}/opening-hours/h`], [`${panel}/opening-hours`, `${panel}/opening-hours/h`]],
  ["publishLocation", () => actions.publishLocation(P, "l"), "put", [`${base}/locations/l/publish`], [`${panel}/locations`, `${panel}/locations/order`, `${panel}/locations/l`]],
  ["unpublishLocation", () => actions.unpublishLocation(P, "l"), "put", [`${base}/locations/l/unpublish`], [`${panel}/locations`, `${panel}/locations/order`, `${panel}/locations/l`]],
  ["publishMedia", () => actions.publishMedia(P, "m"), "put", [`${base}/media/m/publish`], [`${panel}/media`]],
  ["unpublishMedia", () => actions.unpublishMedia(P, "m"), "put", [`${base}/media/m/unpublish`], [`${panel}/media`]],
  ["createProductCategory", () => actions.createProductCategory(P, { name: "Té", catalogKind: "DRINK" as never }), "post", [`${base}/product-categories`, { name: "Té", catalogKind: "DRINK" }], [`${panel}/categories`, `${panel}/products`]],
  ["updateProductCategory", () => actions.updateProductCategory(P, "c", { name: "Té", catalogKind: "DRINK" as never }), "put", [`${base}/product-categories/c`, { name: "Té", catalogKind: "DRINK" }], [`${panel}/categories`, `${panel}/categories/c/edit`, `${panel}/products`]],
  ["deleteProductCategory", () => actions.deleteProductCategory(P, "c"), "delete", [`${base}/product-categories/c`], [`${panel}/categories`, `${panel}/products`]],
  ["deleteProjectMember", () => actions.deleteProjectMember(P, "m"), "delete", [`${base}/members/m`], [`${panel}/members`, `${panel}/members/m`]],
  ["replaceMemberPermissions", () => permissions.replaceMemberPermissions(P, "m", { MEDIA: "READ" }), "put", [`${base}/members/m/permissions`, { permissions: { MEDIA: "READ" } }], [`${panel}/members/m`, `${panel}/members/m/edit`]],
  ["createPlan", () => plans.createPlan({ name: "Pro" } as never), "post", ["/admin/plans", { name: "Pro" }], ["/dashboard/admin/plans"]],
  ["updatePlan", () => plans.updatePlan("p", { name: "Pro" } as never), "put", ["/admin/plans/p", { name: "Pro" }], ["/dashboard/admin/plans", "/dashboard/admin/plans/p/edit"]],
  ["deletePlan", () => plans.deletePlan("p"), "delete", ["/admin/plans/p"], ["/dashboard/admin/plans"]],
  ["verifyUserEmail", () => verifyUserEmail(U), "post", [`/admin/users/${U}/verify-email`], ["/dashboard/admin/users", `/dashboard/admin/users/${U}`]],
  ["createProjectMember", () => actions.createProjectMember({ projectId: P, userId: U, role: "ADMIN" }), "post", [`${base}/members`, { userId: U, role: "ADMIN", isActive: true }], [`${panel}/members`]],
];

describe("acciones que modifican", () => {
  it.each(MUTATIONS)("%s envía la petición y refresca sus pantallas", async (_name, action, method, request, paths) => {
    expect(await action()).toMatchObject({ status: "success" });
    expect(api[method].mock.calls).toEqual([request]);
    expect(revalidated()).toEqual(paths);
  });

  it.each(MUTATIONS)("%s devuelve el error de la API sin refrescar", async (_name, action, method) => {
    api[method].mockRejectedValue(apiError(409, "Plan name already exists"));
    expect(await action()).toEqual({
      status: "error",
      errors: [
        { title: "Nombre en uso", message: "Ya existe un plan con ese nombre (también cuentan los planes eliminados).", statusCode: 409 },
      ],
    });
    expect(revalidated()).toEqual([]);
  });
});

const READS: [string, Action, string][] = [
  ["getProjects", () => actions.getProjects(), "/admin/projects"],
  ["getUsers", () => actions.getUsers(), "/admin/users"],
  ["getProjectMembers", () => actions.getProjectMembers(P), `${base}/members`],
  ["fetchProductCategories", () => actions.fetchProductCategories(P), `${base}/product-categories`],
  ["getProductCategoryDetail", () => actions.getProductCategoryDetail(P, "c"), `${base}/product-categories/c`],
  ["getBannerDetail", () => actions.getBannerDetail(P, "b"), `${base}/banners/b`],
  ["getMenuProductDetail", () => actions.getMenuProductDetail(P, "m"), `${base}/menu-products/m`],
  ["getEventDetail", () => actions.getEventDetail(P, "e"), `${base}/events/e`],
  ["getAwardDetail", () => actions.getAwardDetail(P, "a"), `${base}/awards/a`],
  ["getLocationDetail", () => actions.getLocationDetail(P, "l"), `${base}/locations/l`],
  ["getProjectMemberDetail", () => actions.getProjectMemberDetail(P, "m"), `${base}/members/m`],
  ["getUserDetail", () => actions.getUserDetail(U), `/admin/users/${U}`],
  ["getProjectDashboardSummary", () => actions.getProjectDashboardSummary(P), `${base}/dashboard/summary`],
  ["getMyPermissions", () => permissions.getMyPermissions(P), `${base}/me/permissions`],
  ["getMemberPermissions", () => permissions.getMemberPermissions(P, "m"), `${base}/members/m/permissions`],
  ["getPlans", () => plans.getPlans(), "/admin/plans"],
  ["getPlan", () => plans.getPlan("p"), "/admin/plans/p"],
  ["getCmsResources", () => plans.getCmsResources(), "/admin/resources"],
  ["fetchProductCategoriesForReorder", () => actions.fetchProductCategoriesForReorder(P), `${base}/product-categories`],
  ["fetchMenuProductsForReorder", () => actions.fetchMenuProductsForReorder(P), `${base}/menu-products`],
  ["fetchEventsForReorder", () => actions.fetchEventsForReorder(P), `${base}/events`],
  ["fetchAwardsForReorder", () => actions.fetchAwardsForReorder(P), `${base}/awards`],
  ["fetchBannersForReorder", () => actions.fetchBannersForReorder(P), `${base}/banners`],
  ["fetchMediaForReorder", () => actions.fetchMediaForReorder(P), `${base}/media`],
  ["fetchActionButtonsForReorder", () => actions.fetchActionButtonsForReorder(P), `${base}/action-buttons`],
  ["fetchLocationsForReorder", () => actions.fetchLocationsForReorder(P), `${base}/locations`],
];

describe("acciones que consultan", () => {
  it.each(READS)("%s devuelve los datos de la API", async (_name, action, url) => {
    const data = [{ id: "x1" }];
    api.get.mockResolvedValue({ data: { data } });
    expect(await action()).toEqual({ status: "success", data });
    expect(api.get.mock.calls[0][0]).toBe(url);
  });

  it.each(READS)("%s explica un fallo de red sin código de estado", async (_name, action) => {
    api.get.mockRejectedValue(new Error("connect ECONNREFUSED"));
    expect(await action()).toEqual({
      status: "error",
      errors: [{ title: expect.any(String), message: "connect ECONNREFUSED" }],
    });
  });

  it("pide las listas para ordenar completas y por posición", async () => {
    await actions.fetchBannersForReorder(P);
    expect(api.get.mock.calls[0][1]).toEqual({ params: { pagination: false, orderBy: "sortOrder", order: "ASC" } });
  });

  it("getProjectSummary solo devuelve nombre e imagen", async () => {
    api.get.mockResolvedValue({ data: { data: { id: P, name: "Café", avatarUrl: "a", domain: "x" } } });
    expect(await actions.getProjectSummary(P)).toEqual({ status: "success", data: { id: P, name: "Café", avatarUrl: "a", avatar_url: undefined } });
  });

  it("getProjectContent muestra vacías las listas sin permiso", async () => {
    api.get.mockImplementation(async (url: string) => {
      if (url.endsWith("/events")) {
        throw apiError(403, "no");
      }
      return { data: { data: url === base ? { id: P } : [{ id: url }] } };
    });
    expect(await actions.getProjectContent(P)).toMatchObject({
      status: "success",
      data: { selectedProject: { id: P }, events: [], banners: [{ id: `${base}/banners` }] },
    });
    api.get.mockRejectedValue(apiError(404, "No existe"));
    expect(await actions.getProjectContent(P)).toMatchObject({ status: "error", errors: [{ message: "No existe", statusCode: 404 }] });
  });
});

describe("listados con filtros", () => {
  const ids = (result: unknown) => (result as { data: { items: { id: string }[] } }).data.items.map((item) => item.id);
  const day = 24 * 60 * 60 * 1000;
  const inDays = (n: number) => new Date(Date.now() + n * day).toISOString();

  it.each([
    ["fetchBannersPage", "banners"],
    ["fetchProductCategoriesPage", "product-categories"],
    ["fetchMenuProductsPage", "menu-products"],
    ["fetchEventsPage", "events"],
    ["fetchAwardsPage", "awards"],
    ["fetchMediaPage", "media"],
    ["fetchActionButtonsPage", "action-buttons"],
    ["fetchLocationsPage", "locations"],
  ] as const)("%s sin filtros usa la página de la API", async (name, resource) => {
    api.get.mockResolvedValue({ data: { data: [{ id: "1" }], meta } });
    expect(await actions[name](P, { query: "té", page: "2" })).toEqual({ status: "success", data: { items: [{ id: "1" }], meta } });
    expect(api.get.mock.calls).toEqual([
      [`${base}/${resource}`, { params: { pagination: true, page: 2, limit: 10, orderBy: "sortOrder", order: "ASC", query: "té" } }],
    ]);

    api.get.mockResolvedValue({ data: {} });
    expect(await actions[name](P, {})).toEqual({ status: "success", data: { items: [], meta: { ...meta, totalObjects: 0 } } });

    api.get.mockRejectedValue(apiError(403, "No"));
    expect(await actions[name](P, {})).toMatchObject({ status: "error", errors: [{ statusCode: 403 }] });
  });

  it("filtra y pagina banners en el servidor del CMS", async () => {
    api.get.mockResolvedValue({ data: { data: Array.from({ length: 25 }, (_, i) => ({ id: String(i), isPublished: i % 2 === 0 })) } });
    const result = await actions.fetchBannersPage(P, { pub: "published", page: "9", query: "té" });
    expect(ids(result)).toEqual(["20", "22", "24"]);
    expect(result).toMatchObject({ data: { meta: { page: 2, totalObjects: 13, totalPages: 2, hasPreviousPage: true, hasNextPage: false } } });
    expect(api.get.mock.calls[0][1]).toEqual({ params: { pagination: false, orderBy: "sortOrder", order: "ASC", query: "té" } });
    expect(ids(await actions.fetchBannersPage(P, { pub: "draft", limit: "20" }))).toHaveLength(12);
  });

  it("filtra categorías y productos", async () => {
    const list = [
      { id: "1", isPublished: true, catalogKind: "MENU_ITEM", type: "MENU_ITEM", categoryId: U },
      { id: "2", isPublished: false, catalogKind: "MENU_ITEM", type: "MENU_ITEM", category: { id: U } },
      { id: "3", catalogKind: "MERCHANDISE", type: "MERCHANDISE", categoryId: P },
    ];
    api.get.mockResolvedValue({ data: { data: list } });
    expect(ids(await actions.fetchProductCategoriesPage(P, { pub: "draft" }))).toEqual(["2", "3"]);
    expect(ids(await actions.fetchProductCategoriesPage(P, { pub: "published" }))).toEqual(["1"]);
    expect(ids(await actions.fetchProductCategoriesPage(P, { ptype: "MENU_ITEM" }))).toEqual(["1", "2"]);
    expect(ids(await actions.fetchMenuProductsPage(P, { ptype: "MERCHANDISE" }))).toEqual(["3"]);
    expect(ids(await actions.fetchMenuProductsPage(P, { pcat: U }))).toEqual(["1", "2"]);
    expect(ids(await actions.fetchMenuProductsPage(P, { pcat: U, pub: "draft" }))).toEqual(["2"]);
    expect(ids(await actions.fetchMenuProductsPage(P, { pub: "published" }))).toEqual(["1"]);
  });

  it("separa eventos próximos, pasados y cancelados", async () => {
    api.get.mockResolvedValue({
      data: {
        data: [
          { id: "futuro", startDate: inDays(2), isPublished: true },
          { id: "terminado", startDate: inDays(2), status: "FINISHED" },
          { id: "cancelado", startDate: inDays(-2), status: "CANCELLED" },
          { id: "pasado", startDate: inDays(-3), endDate: inDays(-2), isPublished: true },
          { id: "en curso", startDate: inDays(-3), endDate: inDays(2) },
          { id: "sin fin", startDate: inDays(-3) },
          { id: "sin fechas" },
        ],
      },
    });
    expect(ids(await actions.fetchEventsPage(P, { when: "upcoming" }))).toEqual(["futuro"]);
    expect(ids(await actions.fetchEventsPage(P, { when: "past" }))).toEqual(["terminado", "pasado", "sin fin"]);
    expect(ids(await actions.fetchEventsPage(P, { when: "cancelled" }))).toEqual(["cancelado"]);
    expect(ids(await actions.fetchEventsPage(P, { pub: "published" }))).toEqual(["futuro", "pasado"]);
    expect(ids(await actions.fetchEventsPage(P, { pub: "draft", when: "past" }))).toEqual(["terminado", "sin fin"]);
  });

  it("el filtro de logros sustituye al de publicación", async () => {
    api.get.mockResolvedValue({ data: { data: [{ id: "1", isFeatured: true }, { id: "2", isPublished: true }, { id: "3", isPublished: false }] } });
    expect(ids(await actions.fetchAwardsPage(P, { award: "featured", pub: "published" }))).toEqual(["1"]);
    expect(ids(await actions.fetchAwardsPage(P, { award: "published" }))).toEqual(["2"]);
    expect(ids(await actions.fetchAwardsPage(P, { award: "drafts", pub: "published" }))).toEqual(["1", "3"]);
    expect(ids(await actions.fetchAwardsPage(P, { pub: "draft" }))).toEqual(["1", "3"]);
    expect(ids(await actions.fetchAwardsPage(P, { pub: "published" }))).toEqual(["2"]);
  });

  it("envía a la API los filtros que admite", async () => {
    const params = () => api.get.mock.lastCall![1].params;
    api.get.mockResolvedValue({ data: { data: [{ id: "1", isPublic: true, type: "IMAGE" }, { id: "2", type: "VIDEO" }], meta } });
    expect(ids(await actions.fetchMediaPage(P, { mtype: "IMAGE", pub: "published" }))).toEqual(["1"]);
    expect(params()).toMatchObject({ type: "IMAGE", isPublic: true });
    expect(ids(await actions.fetchMediaPage(P, { pub: "draft" }))).toEqual(["2"]);
    expect(params()).toMatchObject({ isPublic: false });
    await actions.fetchActionButtonsPage(P, { atype: "X", pub: "draft" });
    expect(params()).toMatchObject({ type: "X", isPublished: false });
    await actions.fetchLocationsPage(P, { pub: "published" });
    expect(params()).toMatchObject({ isPublished: true });
    await actions.fetchOpeningHoursPage(P, { orderBy: "startTime", day: "MONDAY", pub: "draft", query: "x" });
    expect(params()).toEqual({ pagination: true, page: 1, limit: 10, orderBy: "startTime", order: "ASC", day: "MONDAY", isPublished: false });
  });
});

describe("formularios de contenido", () => {
  it("crea un banner con botones y la siguiente posición", async () => {
    api.get.mockResolvedValue({ data: { data: [{ sortOrder: 4 }, { sortOrder: null }] } });
    await actions.createBannerFromForm(P, form({ title: " Hola ", buttonLabel: "Ver", buttonUrl: "https://x.test", isPublished: "on" }));
    expect(api.post.mock.calls[0]).toEqual([
      `${base}/banners`,
      {
        title: "Hola", description: undefined, imageUrl: undefined, isActive: true, isPublished: true, sortOrder: 5,
        buttons: [{ label: "Ver", url: "https://x.test", variant: "PRIMARY", target: "_self", isActive: true, sortOrder: 0 }],
      },
    ]);
  });

  it.each([
    ['[{"label":"A"}]', [{ label: "A" }]],
    ["{}", []],
    ["{mal", []],
  ])("lee los botones de %s", async (buttonsJson, buttons) => {
    await actions.updateBannerFromForm(P, "b", form({ title: "T", buttonsJson, isActive: "off", sortOrder: "3" }));
    expect(api.put.mock.calls[0]).toEqual([`${base}/banners/b`, expect.objectContaining({ buttons, isActive: false, sortOrder: 3 })]);
    expect(revalidated()).toEqual([`${panel}/banners`, `${panel}/banners/b`, `${panel}/banners/b/edit`]);
  });

  it("al crear un producto omite lo vacío y al editarlo lo borra", async () => {
    await actions.createProductFromForm(P, form({ name: "Latte", price: "25.5", type: "nada", measurementUnit: "nada" }));
    expect(api.post.mock.calls[0][1]).toEqual({
      name: "Latte", description: undefined, type: expect.any(String), priceCents: 2550,
      isAvailable: true, isActive: true, isPublished: false, isFeatured: false,
    });

    await actions.updateProductFromForm(P, "m", form({ name: "Latte", price: "x", removeImage: "on", imageUrl: "u" }));
    expect(api.put.mock.calls[0][1]).toEqual({
      name: "Latte", description: undefined, imageUrl: null, type: expect.any(String), categoryId: null, measurementValue: null,
      measurementUnit: null, priceCents: null, isAvailable: true, isActive: true, isPublished: false, isFeatured: false, sortOrder: 0,
    });
  });

  it("exige el nombre del producto", async () => {
    expect(await actions.createProductFromForm(P, form({ name: " " }))).toMatchObject({
      status: "error",
      errors: [{ message: "El nombre del producto es requerido." }],
    });
  });

  it("envía las fechas con la hora de Guatemala y la ubicación del evento", async () => {
    const event = { title: "Cata", startDate: "2027-01-10T18:00", locationLatitude: "14.6", locationLongitude: "-90.5", locationFullAddress: "Zona 1", capacity: "20", sortOrder: "1" };
    await actions.createEventFromForm(P, form(event));
    expect(api.post.mock.calls[0][1]).toMatchObject({
      startDate: "2027-01-10T18:00:00.000-06:00", location: { latitude: 14.6, longitude: -90.5, fullAddress: "Zona 1" }, capacity: 20, status: "ACTIVE", sortOrder: 1,
    });
    await actions.updateEventFromForm(P, "e", form({ ...event, removeLocation: "on", capacity: "" }));
    expect(api.put.mock.calls[0][1]).toMatchObject({ endDate: null, location: null, capacity: null, priceCents: null });
  });

  it("guarda los datos del logro", async () => {
    await actions.createAwardFromForm(P, form({ title: "Oro", awardedAt: "2027-01-10", sortOrder: "2" }));
    expect(api.post.mock.calls[0]).toEqual([`${base}/awards`, expect.objectContaining({ title: "Oro", awardedAt: "2027-01-10T00:00:00.000-06:00", sortOrder: 2 })]);
    await actions.updateAwardFromForm(P, "a", form({ title: "Oro" }));
    expect(api.put.mock.calls[0]).toEqual([`${base}/awards/a`, expect.objectContaining({ sourceName: null, sourceUrl: null, awardedAt: null, sortOrder: 0 })]);
  });

  it.each([
    ["banner", () => actions.createBannerFromForm(P, form({ sortOrder: "0" })), "post"],
    ["producto", () => actions.createProductFromForm(P, form({ name: "x" })), "post"],
    ["evento", () => actions.createEventFromForm(P, form({ sortOrder: "0" })), "post"],
    ["logro", () => actions.createAwardFromForm(P, form({ sortOrder: "0" })), "post"],
    ["banner editado", () => actions.updateBannerFromForm(P, "x", form({ sortOrder: "0" })), "put"],
    ["producto editado", () => actions.updateProductFromForm(P, "x", form({})), "put"],
    ["evento editado", () => actions.updateEventFromForm(P, "x", form({})), "put"],
    ["logro editado", () => actions.updateAwardFromForm(P, "x", form({})), "put"],
    ["usuario", () => actions.createUser(form({})), "post"],
    ["usuario editado", () => actions.updateUser(U, form({})), "put"],
    ["ubicación", () => actions.createLocationFromForm(P, form({ title: "x", latitude: "1", longitude: "1", fullAddress: "x" })), "post"],
  ] as const)("devuelve el error de la API al guardar un %s", async (_name, action, method) => {
    api[method].mockRejectedValue(apiError(400, "Dato inválido"));
    expect(await action()).toMatchObject({ status: "error", errors: [{ message: "Dato inválido", statusCode: 400 }] });
  });

  it("valida la ubicación y la respuesta de la API", async () => {
    const valid = { title: "Centro", latitude: "14.6", longitude: "-90.5", fullAddress: "Zona 1" };
    expect(await actions.createLocationFromForm(P, form({ ...valid, title: "" }))).toMatchObject({ errors: [{ message: "Ingresa el título de la ubicación." }] });
    expect(await actions.createLocationFromForm(P, form({ ...valid, latitude: "x" }))).toMatchObject({ errors: [{ message: "Selecciona una ubicación válida en el mapa." }] });
    expect(await actions.createLocationFromForm(P, form(valid))).toEqual({ status: "success", data: { id: "x1" } });
    expect(await actions.updateLocationFromForm(P, "l", form({ ...valid, previousImageUrl: "u" }))).toMatchObject({ status: "success" });
    expect(api.put.mock.calls[0][1]).toMatchObject({ imageUrl: "u", latitude: 14.6, isPublished: false });
    api.post.mockResolvedValue({ status: 201, data: {} });
    api.put.mockResolvedValue({ status: 200, data: {} });
    expect(await actions.createLocationFromForm(P, form(valid))).toMatchObject({ errors: [{ title: "Respuesta inválida del API", statusCode: 201 }] });
    expect(await actions.updateLocationFromForm(P, "l", form(valid))).toMatchObject({ errors: [{ title: "Respuesta inválida del API", statusCode: 200 }] });
  });

  it("valida el medio antes de enviarlo", async () => {
    expect(await actions.createMediaFromForm(P, form({ type: "AUDIO" }))).toMatchObject({ status: "error" });
    expect(await actions.createMediaFromForm(P, form({ type: "IMAGE" }))).toMatchObject({ status: "error" });
    expect(await actions.createMediaFromForm(P, form({ type: "VIDEO" }))).toMatchObject({ status: "error" });
    expect(api.post).not.toHaveBeenCalled();
    await actions.createMediaFromForm(P, form({ type: "VIDEO", value: "https://v.test", isPublic: "on" }));
    expect(api.post.mock.calls[0]).toEqual([`${base}/media`, { type: "VIDEO", value: "https://v.test", isPublic: true, isActive: true }]);
  });
});

describe("proyectos y usuarios", () => {
  it("solo un super administrador crea o edita proyectos", async () => {
    getSession.mockResolvedValue({ platformRole: "USER" });
    await expect(actions.createProject(form({}))).rejects.toThrow("redirect /dashboard");
    await expect(actions.updateProject(P, form({}))).rejects.toThrow("redirect /dashboard");
    expect(await actions.createProjectMember({ projectId: P, userId: U, role: "ADMIN" })).toMatchObject({ errors: [{ title: "No autorizado" }] });
    expect(api.post).not.toHaveBeenCalled();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("valida el miembro antes de crearlo", async () => {
    expect(await actions.createProjectMember({ projectId: "x", userId: U, role: "ADMIN" })).toEqual({
      status: "error",
      errors: [{ title: "Datos inválidos", message: "Identificador de proyecto inválido" }],
    });
    expect(await actions.createProjectMember({ projectId: P, userId: "x", role: "ADMIN" })).toMatchObject({
      errors: [{ message: "Identificador de usuario inválido" }],
    });
    api.post.mockResolvedValue({ data: {} });
    expect(await actions.createProjectMember({ projectId: P, userId: U, role: "ADMIN" })).toMatchObject({ errors: [{ title: "Respuesta inválida" }] });
  });

  it("al crear un usuario asigna sus proyectos e informa de los que fallan", async () => {
    api.post.mockImplementation(async (url: string) => {
      if (url.includes("/admin/projects/malo/")) {
        throw apiError(404, "No existe");
      }
      return { data: { data: { id: U } } };
    });
    const projectMembershipsJson = JSON.stringify([
      { projectId: ` ${P} `, role: "OWNER" }, { projectId: "malo", role: "ADMIN" }, { projectId: "x", role: "JEFE" }, null, { role: "ADMIN" }, 3,
    ]);
    expect(await actions.createUser(form({ name: "ana", projectMembershipsJson }))).toEqual({
      status: "success",
      data: { userId: U, assignmentErrors: ["malo: No existe"] },
    });
    expect(api.post.mock.calls[1]).toEqual([`${base}/members`, { userId: U, role: "OWNER", isActive: true }]);
    expect(api.post).toHaveBeenCalledTimes(3);
  });

  it("al editar un usuario retira los proyectos que ya no están", async () => {
    api.delete.mockRejectedValueOnce(new Error("sin red"));
    const data = form({
      name: "ana",
      projectMembershipsJson: JSON.stringify([{ projectId: P, role: "ADMIN" }]),
      existingProjectMembershipsJson: JSON.stringify([
        { projectId: P, memberId: "m1" }, { projectId: "q", memberId: "m2" }, { projectId: "r", memberId: "m3" }, { projectId: "s" }, null,
      ]),
    });
    expect(await actions.updateUser(U, data)).toEqual({ status: "success", data: { assignmentErrors: ["q: sin red"] } });
    expect(api.delete.mock.calls).toEqual([["/admin/projects/q/members/m2"], ["/admin/projects/r/members/m3"]]);
    expect(revalidated()).toEqual(["/dashboard/projects/r/members", `${panel}/members`, "/dashboard/admin/users", `/dashboard/admin/users/${U}`]);
  });

  it.each(["{mal", "{}"])("ignora membresías con JSON no válido: %s", async (json) => {
    expect(await actions.updateUser(U, form({ projectMembershipsJson: json, existingProjectMembershipsJson: json }))).toEqual({
      status: "success",
      data: { assignmentErrors: undefined },
    });
    expect(api.post).not.toHaveBeenCalled();
  });

  it("acepta la lista simple de proyectos con un rol común", async () => {
    const data = form({ assignProjectRole: "ADMIN" });
    data.append("assignProjectId", P);
    data.append("assignProjectId", " ");
    await actions.updateUser(U, data);
    expect(api.post.mock.calls).toEqual([[`${base}/members`, { userId: U, role: "ADMIN", isActive: true }]]);
    data.set("assignProjectRole", "JEFE");
    await actions.updateUser(U, data);
    expect(api.post.mock.lastCall![1]).toMatchObject({ role: "MARKETING" });
  });

  it("sin ser super administrador no toca los proyectos", async () => {
    getSession.mockResolvedValue({ platformRole: "SYSADMIN" });
    expect(await actions.updateUser(U, form({ assignProjectId: P }))).toEqual({ status: "success", data: { assignmentErrors: undefined } });
    expect(api.post).not.toHaveBeenCalled();
  });

  it("avisa si la API no devuelve el usuario creado", async () => {
    api.post.mockResolvedValue({ data: {} });
    expect(await actions.createUser(form({}))).toMatchObject({ errors: [{ title: "Respuesta inválida" }] });
  });

  it("edita el rol del miembro y conserva su estado", async () => {
    api.get.mockResolvedValue({ data: { data: { id: "m", userId: U, isActive: false } } });
    await expect(actions.updateProjectMember(P, "m", form({ userId: U, role: "OWNER" }))).rejects.toThrow(`redirect ${panel}/members`);
    expect(api.put.mock.calls[0]).toEqual([`${base}/members/m`, { userId: U, role: "OWNER", isActive: false }]);
  });

  it.each([{ role: "OWNER" }, { userId: "otro", role: "OWNER" }])("no edita el miembro con datos que no coinciden: %o", async (values) => {
    api.get.mockResolvedValue({ data: { data: { id: "m", userId: U } } });
    await expect(actions.updateProjectMember(P, "m", form(values as Record<string, string>))).rejects.toThrow(`redirect ${panel}/members/m/edit`);
    expect(api.put).not.toHaveBeenCalled();
  });
});
