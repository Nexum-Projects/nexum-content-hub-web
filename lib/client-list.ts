import { coerceListLimit } from "./project-list-query";

/** Valores del filtro de estado en la URL. */
export const ACTIVE_STATUSES = ["active", "inactive"] as const;

export const compareText = (a = "", b = "") => a.localeCompare(b, "es", { sensitivity: "base" });

export const compareActive = (a?: boolean, b?: boolean) => Number(a !== false) - Number(b !== false);

const toEpoch = (value?: string | null) => (value && new Date(value).getTime()) || 0;

export const compareDate = (a?: string | null, b?: string | null) => toEpoch(a) - toEpoch(b);

export function matchesStatus(status: string, isActive?: boolean) {
  return status === "all" || (status === "active") === (isActive !== false);
}

export function matchesText(query: string, fields: readonly (string | null | undefined)[]) {
  const term = query.trim().toLowerCase();
  return fields.some((field) => (field ?? "").toLowerCase().includes(term));
}

/** Página de una lista que ya está completa en el navegador, según los parámetros de la URL. */
export function paginateItems<T>(items: readonly T[], searchParams: Pick<URLSearchParams, "get">) {
  const limit = coerceListLimit(searchParams.get("limit") ?? undefined);
  const totalPages = Math.max(1, Math.ceil(items.length / limit));
  const requested = Number.parseInt(searchParams.get("page") ?? "1", 10) || 1;
  const page = Math.min(Math.max(1, requested), totalPages);

  return {
    pageItems: items.slice((page - 1) * limit, page * limit),
    meta: {
      page,
      limit,
      totalObjects: items.length,
      totalPages,
      hasPreviousPage: page > 1,
      hasNextPage: page < totalPages,
    },
  };
}
