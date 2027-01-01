import { describe, expect, it } from "vitest";

import type { DashboardData } from "@/app/actions/content";
import { recentActivity, siteUrl } from "./project-overview";

const data = (lists: Record<string, object[]>) =>
  ({ products: [], events: [], banners: [], awards: [], ...lists }) as unknown as DashboardData;

describe("recentActivity", () => {
  it("ordena por la última modificación y usa la creación si no hay otra fecha", () => {
    const items = recentActivity(
      data({
        products: [{ id: "1", name: "Latte", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-03-01T00:00:00Z" }],
        events: [{ id: "1", title: "Cata", createdAt: "2026-04-01T00:00:00Z" }],
        banners: [{ id: "1", title: "Portada", createdAt: "2026-02-01T00:00:00Z" }],
      }),
    );

    expect(items.map((item) => item.text)).toEqual(["Evento: Cata", "Producto: Latte", "Banner: Portada"]);
    expect(items[1].at).toBe("2026-03-01T00:00:00Z");
  });

  it("omite los registros sin fecha y devuelve cinco como máximo", () => {
    const awards = Array.from({ length: 7 }, (_, i) => ({ id: `${i}`, title: `Logro ${i}`, createdAt: `2026-01-0${i + 1}T00:00:00Z` }));

    expect(recentActivity(data({ awards, products: [{ id: "x", name: "Sin fecha" }] }))).toHaveLength(5);
  });

  it("no inventa actividad", () => {
    expect(recentActivity(null)).toEqual([]);
    expect(recentActivity(data({}))).toEqual([]);
  });
});

describe("siteUrl", () => {
  it.each([
    ["ejemplo.com", "https://ejemplo.com"],
    [" www.ejemplo.com ", "https://www.ejemplo.com"],
    ["http://ejemplo.com", "http://ejemplo.com"],
    ["HTTPS://ejemplo.com/menu", "HTTPS://ejemplo.com/menu"],
  ])("enlaza %s", (domain, expected) => expect(siteUrl(domain)).toBe(expected));

  it.each([
    undefined,
    null,
    "  ",
    "pendiente",
    "N/A",
    "123",
    "no es un dominio",
    "info@ejemplo.com",
    "https://usuario:clave@ejemplo.com",
    "ftp://ejemplo.com",
    "javascript:alert(1)",
    "data:text/html,hola",
  ])("no enlaza %s", (domain) => expect(siteUrl(domain)).toBeNull());
});
