import { describe, expect, it } from "vitest";

import * as q from "./project-list-query";

describe("listados", () => {
  it("usa valores por defecto con parámetros ausentes o inválidos", () => {
    const expected = { page: 1, limit: 10, query: undefined, orderBy: "sortOrder", order: "ASC", publish: "all" };
    expect(q.parseBannerListQuery({})).toEqual(expected);
    expect(q.parseBannerListQuery({ page: "-3", limit: "7", query: "  ", orderBy: "x", order: "x", pub: "x" })).toEqual(expected);
  });

  it("lee los parámetros válidos y el primero de los repetidos", () => {
    expect(
      q.parseBannerListQuery({ page: ["3", "9"], limit: "50", query: " café ", orderBy: "title", order: "desc", pub: "Draft" }),
    ).toEqual({ page: 3, limit: 50, query: "café", orderBy: "title", order: "DESC", publish: "draft" });
  });

  it("filtra cada sección solo por valores conocidos", () => {
    const id = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
    expect(q.parseMenuProductListQuery({ ptype: "nada", pcat: id })).toMatchObject({ productType: "all", productCategory: id });
    expect(q.parseProductCategoryFilter({ pcat: "1 or 1" })).toBe("all");
    expect(q.parseProductCategoryListQuery({ pub: "published" })).toMatchObject({ catalogKind: "all", publish: "published" });
    expect(q.parseEventListQuery({ when: "past", order: "desc" })).toMatchObject({ when: "past", order: "DESC" });
    expect(q.parseEventWhenFilter({ when: "x" })).toBe("all");
    expect(q.parseAwardListQuery({ award: "featured" })).toMatchObject({ award: "featured", order: "ASC" });
    expect(q.parseAwardScopeFilter({ award: "x" })).toBe("all");
    expect(q.parseMediaListQuery({ mtype: "video" })).toMatchObject({ mediaType: "VIDEO" });
    expect(q.parseMediaTypeFilter({})).toBe("all");
    expect(q.parseActionButtonListQuery({ atype: "whatsapp" })).toMatchObject({ actionType: "WHATSAPP" });
    expect(q.parseActionButtonTypeFilter({ atype: "x1" })).toBe("all");
    expect(q.parseOpeningHourListQuery({ day: "monday" })).toMatchObject({ day: "MONDAY", orderBy: "day" });
    expect(q.parseOpeningHourDayFilter({ day: "lunes" })).toBe("all");
    expect(q.parseLocationListQuery({ orderBy: "fullAddress" })).toMatchObject({ orderBy: "fullAddress", order: "ASC" });
  });

  it("solo envía la búsqueda cuando existe", () => {
    const base = { page: 2, limit: 20, orderBy: "title", order: "ASC" } as const;
    expect(q.toListRequestParams(base)).toEqual({ ...base, pagination: true });
    expect(q.toListRequestParams({ ...base, query: "té" })).toEqual({ ...base, pagination: true, query: "té" });
  });
});
