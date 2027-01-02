"use client";

import { useProjectListNavigation } from "./use-project-list-navigation";

const ALL = "all";

/** Búsqueda, filtros y orden de un listado, guardados en la URL. */
export function useListFilters<F extends string>({
  basePath,
  filters,
  sortFields,
  defaultOrderBy = "sortOrder",
}: {
  basePath: string;
  /** Nombre de cada filtro en la URL y, si se indica, los valores que admite. */
  filters: Record<F, readonly string[] | null>;
  sortFields: readonly string[];
  defaultOrderBy?: string;
}) {
  const { pushParams, isPending, searchParams } = useProjectListNavigation(basePath);

  const names = Object.keys(filters) as F[];
  const valueOf = (name: F) => {
    const value = searchParams.get(name) ?? ALL;
    return filters[name]?.includes(value) === false ? ALL : value;
  };
  const values = Object.fromEntries(names.map((name) => [name, valueOf(name)])) as Record<F, string>;

  const query = searchParams.get("query") ?? "";
  const rawOrderBy = searchParams.get("orderBy") ?? defaultOrderBy;
  const orderBy = sortFields.includes(rawOrderBy) ? rawOrderBy : defaultOrderBy;
  const order: "ASC" | "DESC" = searchParams.get("order")?.toUpperCase() === "DESC" ? "DESC" : "ASC";

  return {
    activeFiltersCount: names.filter((name) => values[name] !== ALL).length + (query.trim() ? 1 : 0),
    clearFilters: () => pushParams({ query: null, ...Object.fromEntries(names.map((name) => [name, null])) }),
    isPending,
    order,
    orderBy,
    pushParams,
    query,
    searchParams,
    setFilter: (name: string, value: string) => pushParams({ [name]: value === ALL ? null : value }),
    sortBy: (field: string) =>
      pushParams({ orderBy: field, order: orderBy === field && order === "ASC" ? "DESC" : "ASC" }),
    values,
  };
}

export type ListFilters<F extends string = string> = ReturnType<typeof useListFilters<F>>;
