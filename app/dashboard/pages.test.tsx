// @vitest-environment jsdom
/// <reference types="vite/client" />
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { api, getSession, getAuthenticatedUserId } = vi.hoisted(() => ({
  api: { get: vi.fn() },
  getSession: vi.fn(),
  getAuthenticatedUserId: vi.fn(),
}));
vi.mock("@/app/actions/baseAxios", () => ({ default: api }));
vi.mock("@/app/actions/auth/getSession", () => ({ default: getSession }));
vi.mock("@/app/actions/auth", () => ({ getSession, getAuthenticatedUserId }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
  unstable_rethrow: () => {},
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
// Es un componente de servidor anidado, que jsdom no puede mostrar; tiene su propio test.
vi.mock("@/components/project-members/member-permissions-section", () => ({
  MemberPermissionsSection: ({ isOwner, memberId }: { isOwner: boolean; memberId: string }) => `Permisos de ${memberId}, propietario: ${isOwner}`,
}));
vi.mock("@/components/events/event-location-picker", () => ({ EventLocationPicker: () => null }));

const P = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const U = "3f2504e0-4f89-41d3-9a0c-0305e82c3302";
const dates = { createdAt: "2027-01-02T12:00:00Z", updatedAt: "2027-01-03T12:00:00Z" };
const image = "https://cdn.test/foto.png";
const item = { isActive: true, isPublished: true, isFeatured: true, sortOrder: 3, imageUrl: image, description: "<p>Muy <b>rico</b></p>", ...dates };
const place = { latitude: 14.6, longitude: -90.5, fullAddress: "Zona 10, Guatemala" };

const project = { id: P, name: "Café Demo", slug: "cafe", domain: "cafe.test", planId: "plan1", isActive: true, logoUrl: image, avatarUrl: image, ...dates };
const ana = { id: U, name: "Ana", email: "ana@cafe.test", platformRole: "USER", isActive: true, emailVerifiedAt: dates.createdAt, avatarUrl: image, ...dates };
const category = { ...item, id: "c1", name: "Calientes", slug: "calientes", catalogKind: "MENU_ITEM", menuSection: "DRINKS" };
const product = { ...item, id: "x", name: "Latte", slug: "latte", type: "MENU_ITEM", categoryId: "c1", category, priceCents: 2850, measurementValue: 340, measurementUnit: "GRAMS", isAvailable: true };
const banner = { ...item, id: "x", title: "Temporada", buttons: [{ id: "b", label: "Ver menú", url: "/menu", variant: "PRIMARY", target: "_blank", isActive: true, sortOrder: 0 }] };
const event = { ...item, id: "x", title: "Noche de jazz", slug: "jazz", startDate: dates.createdAt, endDate: dates.updatedAt, status: "ACTIVE", capacity: 80, priceCents: 12500, location: place };
const award = { ...item, id: "x", title: "Mejor café", sourceName: "Guía", sourceUrl: "https://guia.test/premio", awardedAt: "2026-05-01" };
const location = { ...item, ...place, id: "x", title: "Sucursal Centro" };
const member = { id: "x", projectId: P, userId: U, role: "MARKETING", isActive: true, user: ana, ...dates };
const plan = { id: "plan1", name: "Completo", description: "Todo", resources: ["BANNERS"], isActive: true };

const base = `/admin/projects/${P}`;
const DATA: Record<string, unknown> = {
  "/admin/projects": [project],
  "/admin/users": [ana],
  [`/admin/users/${U}`]: ana,
  "/admin/plans": [plan],
  "/admin/plans/x": plan,
  "/admin/resources": ["BANNERS", "AWARDS"],
  [base]: project,
  [`${base}/dashboard/summary`]: { banners: 11, products: 12, events: 13, awards: 14 },
  [`${base}/me/permissions`]: { BANNERS: "WRITE" },
  [`${base}/members`]: [member],
  [`${base}/members/x`]: member,
  [`${base}/members/x/permissions`]: { BANNERS: "WRITE" },
  [`${base}/product-categories`]: [category],
  [`${base}/product-categories/x`]: category,
  [`${base}/menu-products`]: [product],
  [`${base}/menu-products/x`]: product,
  [`${base}/banners`]: [banner],
  [`${base}/banners/x`]: banner,
  [`${base}/events`]: [event],
  [`${base}/events/x`]: event,
  [`${base}/awards`]: [award],
  [`${base}/awards/x`]: award,
  [`${base}/locations`]: [location],
  [`${base}/locations/x`]: location,
  [`${base}/media`]: [{ id: "x", type: "IMAGE", value: image, isPublic: true, sortOrder: 0, ...dates }],
  [`${base}/action-buttons`]: [{ id: "x", type: "INSTAGRAM", value: "https://instagram.com/cafe", isPublished: true, sortOrder: 0, ...dates }],
  [`${base}/opening-hours`]: [{ id: "x", day: "MONDAY", startTime: "08:00:00", endTime: "17:00:00", isPublished: true, ...dates }],
};
const meta = { page: 1, limit: 10, totalObjects: 1, totalPages: 1, hasPreviousPage: false, hasNextPage: false };

/** Respuestas que sustituyen a `DATA`; un `Error` simula que la API falla. */
let overrides: Record<string, unknown> = {};

type Page = (props: { params: Promise<object>; searchParams: Promise<object> }) => ReactNode | Promise<ReactNode>;
const PAGES = import.meta.glob<{ default: Page }>("./**/page.tsx");
const params = { projectId: P, userId: U, planId: "x", productId: "x", bannerId: "x", eventId: "x", awardId: "x", locationId: "x", memberId: "x", categoryId: "x" };
const PROJECT = "projects/[projectId]";

async function open(route: string, searchParams = {}) {
  const { default: Page } = await PAGES[route ? `./${route}/page.tsx` : "./page.tsx"]();
  return render(<>{await Page({ params: Promise.resolve(params), searchParams: Promise.resolve(searchParams) })}</>).container;
}
const as = (platformRole: string | null) => getSession.mockResolvedValue(platformRole && { platformRole, name: "Ana", email: ana.email });

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.clearAllMocks();
  overrides = {};
  as("SUPER_ADMIN");
  getAuthenticatedUserId.mockResolvedValue(U);
  api.get.mockImplementation(async (url: string) => {
    const data = url in overrides ? overrides[url] : DATA[url];
    if (data instanceof Error) throw data;
    if (data === undefined) throw new Error(`Sin datos para ${url}`);
    return { status: 200, data: { data, meta } };
  });
});

/** Ruta, título y datos de la API que debe mostrar. */
const ROUTES: [string, string, string[]][] = [
  ["", "Proyectos", ["Café Demo"]],
  ["profile", "Ana", ["ana@cafe.test"]],
  ["admin/plans", "Planes", ["Completo"]],
  ["admin/plans/new", "Nuevo plan", ["Banners", "Logros / Premios"]],
  ["admin/plans/[planId]/edit", "Editar plan", ["Banners"]],
  ["admin/users", "Administración", ["ana@cafe.test"]],
  ["admin/users/new", "Nuevo usuario", ["Crear usuario"]],
  ["admin/users/[userId]", "Ana", ["ana@cafe.test"]],
  ["admin/users/[userId]/edit", "Editar · Ana", ["Café Demo", "Marketing"]],
  ["projects/new", "Nuevo proyecto", ["Completo"]],
  [PROJECT, "Café Demo", ["11", "12", "13", "14", "Latte"]],
  [`${PROJECT}/settings`, "Configuración del proyecto", ["Completo"]],
  [`${PROJECT}/members`, "Miembros", ["ana@cafe.test"]],
  [`${PROJECT}/members/[memberId]`, "Ana", ["ana@cafe.test", "Marketing"]],
  [`${PROJECT}/members/[memberId]/edit`, "Ana", ["Marketing", "Permisos de x, propietario: false"]],
  [`${PROJECT}/categories`, "Categorías", ["Calientes"]],
  [`${PROJECT}/categories/new`, "Nueva categoría", ["Crear categoría"]],
  [`${PROJECT}/categories/[categoryId]/edit`, "Editar categoría", ["Calientes"]],
  [`${PROJECT}/categories/order`, "Ordenar categorías", ["Calientes"]],
  [`${PROJECT}/products`, "Menú / Productos", ["Latte", "Q 28.50"]],
  [`${PROJECT}/products/new`, "Nuevo producto", ["Calientes"]],
  [`${PROJECT}/products/[productId]`, "Latte", ["Calientes", "340 g", "Q 28.50", "Muy rico"]],
  [`${PROJECT}/products/[productId]/edit`, "Editar contenido", ["Latte", "Calientes", "28.50"]],
  [`${PROJECT}/products/order`, "Ordenar productos", ["Latte"]],
  [`${PROJECT}/banners`, "Banners", ["Temporada"]],
  [`${PROJECT}/banners/new`, "Nuevo banner", ["Crear banner"]],
  [`${PROJECT}/banners/[bannerId]`, "Temporada", ["Ver menú", "/menu", "Muy rico"]],
  [`${PROJECT}/banners/[bannerId]/edit`, "Editar contenido", ["Temporada", "/menu"]],
  [`${PROJECT}/banners/order`, "Ordenar banners", ["Temporada"]],
  [`${PROJECT}/events`, "Eventos", ["Noche de jazz"]],
  [`${PROJECT}/events/new`, "Nuevo evento", ["Crear evento"]],
  [`${PROJECT}/events/[eventId]`, "Noche de jazz", ["Zona 10, Guatemala", "80", "Q 125.00", "Muy rico"]],
  [`${PROJECT}/events/[eventId]/edit`, "Editar contenido", ["Noche de jazz", "80", "125.00"]],
  [`${PROJECT}/events/order`, "Ordenar eventos", ["Noche de jazz"]],
  [`${PROJECT}/awards`, "Logros / Premios", ["Mejor café"]],
  [`${PROJECT}/awards/new`, "Nuevo logro / premio", ["Crear logro"]],
  [`${PROJECT}/awards/[awardId]`, "Mejor café", ["Guía", "https://guia.test/premio", "Muy rico"]],
  [`${PROJECT}/awards/[awardId]/edit`, "Editar contenido", ["Mejor café", "Guía"]],
  [`${PROJECT}/awards/order`, "Ordenar logros", ["Mejor café"]],
  [`${PROJECT}/media`, "Medios", ["Imagen"]],
  [`${PROJECT}/media/order`, "Ordenar medios", []],
  [`${PROJECT}/locations`, "Ubicaciones", ["Sucursal Centro"]],
  [`${PROJECT}/locations/[locationId]`, "Sucursal Centro", ["Zona 10, Guatemala", "Muy rico"]],
  [`${PROJECT}/locations/order`, "Ordenar ubicaciones", ["Sucursal Centro"]],
  [`${PROJECT}/action-buttons`, "Botones de acción", ["Instagram"]],
  [`${PROJECT}/action-buttons/order`, "Ordenar botones de acción", ["Instagram"]],
  [`${PROJECT}/opening-hours`, "Horario de atención", ["Lunes"]],
];
/** Texto visible y valores de los campos, con espacios normales. */
const text = (container: HTMLElement) =>
  [container.textContent, ...[...container.querySelectorAll("input")].map((input) => input.value)].join(" ").replaceAll("\u00a0", " ");

describe("páginas del panel", () => {
  it("la tabla cubre todas las páginas", () => {
    const listed = ROUTES.map(([route]) => (route ? `./${route}/page.tsx` : "./page.tsx"));
    expect(Object.keys(PAGES).sort()).toEqual(listed.sort());
  });

  it.each(ROUTES)("/%s muestra «%s» con los datos de la API", async (route, title, expected) => {
    const container = await open(route);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(title);
    for (const value of expected) expect(text(container)).toContain(value);
  });

  const routes = ROUTES.map(([route]) => route);
  const superAdminOnly = routes.filter((route) => /^admin\/plans|^projects\/new$|settings$/.test(route));
  const adminOnly = routes.filter((route) => route.startsWith("admin/users"));

  it.each(superAdminOnly)("/%s solo la abre un super administrador", async (route) => {
    for (const role of ["USER", "SYSADMIN", null]) {
      as(role);
      await expect(open(route)).rejects.toThrow("redirect /dashboard");
    }
  });

  it.each(adminOnly)("/%s la abre también un administrador de sistema", async (route) => {
    as("SYSADMIN");
    expect(await open(route)).toBeTruthy();
    for (const role of ["USER", null]) {
      as(role);
      await expect(open(route)).rejects.toThrow("redirect /dashboard");
    }
  });

  it.each(routes.filter((route) => /Id\](\/edit)?$/.test(route) && route !== PROJECT))(
    "/%s responde 404 si la API no encuentra el registro",
    async (route) => {
      api.get.mockRejectedValue(new Error("No existe"));
      await expect(open(route)).rejects.toThrow("404");
    },
  );

  it.each(routes.filter((route) => /(s|media|order)$/.test(route) && !route.endsWith("settings")))(
    "/%s explica que no se pudo cargar",
    async (route) => {
      api.get.mockRejectedValue(new Error("connect ECONNREFUSED"));
      expect(text(await open(route))).toContain("connect ECONNREFUSED");
    },
  );
});

describe("registros con los datos mínimos", () => {
  it.each([
    ["products/[productId]", "menu-products", { id: "x", name: "Taza", type: "MERCHANDISE" }, ["Taza", "Borrador", "Sin imagen"]],
    ["banners/[bannerId]", "banners", { id: "x", title: "Vacío" }, ["Vacío", "Borrador", "Sin descripción"]],
    ["events/[eventId]", "events", { id: "x", title: "Cata" }, ["Cata", "Borrador", "Sin imagen"]],
    ["awards/[awardId]", "awards", { id: "x", title: "Mención" }, ["Mención", "Borrador", "Sin imagen", "Fuente por definir"]],
    ["locations/[locationId]", "locations", { id: "x", title: "Nueva" }, ["Nueva", "Borrador"]],
  ])("%s", async (route, resource, data, expected) => {
    overrides[`${base}/${resource}/x`] = data;
    const shown = text(await open(`${PROJECT}/${route}`));
    for (const value of expected) expect(shown).toContain(value);
  });

  it("el usuario sin foto ni correo verificado", async () => {
    overrides[`/admin/users/${U}`] = { id: U, name: "Luis", email: "luis@cafe.test", platformRole: "SUPER_ADMIN", isActive: false };
    const shown = text(await open("admin/users/[userId]"));
    expect(shown).toContain("Inactivo");
    expect(shown).toContain("Super administrador");
  });
});

describe("dashboard del proyecto", () => {
  it("calcula el resumen si la API no lo devuelve", async () => {
    overrides[`${base}/dashboard/summary`] = new Error("Sin resumen");
    const shown = text(await open(PROJECT));
    expect(shown).toContain("Sin resumen. Se muestra un resumen calculado localmente.");
    expect(shown).toContain("Banners1Registros");
  });
});

describe("perfil", () => {
  it("pide iniciar sesión", async () => {
    as(null);
    await expect(open("profile")).rejects.toThrow("redirect /login");
  });

  it("usa los datos de la sesión si la API falla", async () => {
    api.get.mockRejectedValue(new Error("Sin conexión"));
    expect(text(await open("profile"))).toContain("ana@cafe.test");
  });
});

describe("marcos del panel", () => {
  const children = <p>Contenido</p>;
  const shell = async (path: "./layout.tsx" | "./projects/[projectId]/layout.tsx" | "./projects/[projectId]/members/layout.tsx") => {
    const { default: Layout } = await import.meta.glob<{ default: (props: object) => Promise<ReactNode> }>("./**/layout.tsx")[path]();
    return render(<>{await Layout({ children, params: Promise.resolve(params) })}</>).container;
  };

  it("el menú muestra a la persona con sesión", async () => {
    const shown = text(await shell("./layout.tsx"));
    expect(shown).toContain("Contenido");
    expect(shown).toContain("Ana");
    expect(api.get).toHaveBeenCalledWith(`/admin/users/${U}`);
  });

  it("el proyecto carga los permisos", async () => {
    expect(text(await shell("./projects/[projectId]/layout.tsx"))).toContain("Contenido");
    expect(api.get).toHaveBeenCalledWith(`${base}/me/permissions`);
  });

  it("los miembros solo los ve quien los gestiona", async () => {
    const layout = "./projects/[projectId]/members/layout.tsx";
    expect(text(await shell(layout))).toContain("Contenido");
    as("USER");
    expect(text(await shell(layout))).toContain("Contenido");
    overrides[`${base}/members`] = new Error("403");
    await expect(shell(layout)).rejects.toThrow(`redirect /dashboard/projects/${P}`);
    as(null);
    await expect(shell(layout)).rejects.toThrow(`redirect /dashboard/projects/${P}`);
  });
});
