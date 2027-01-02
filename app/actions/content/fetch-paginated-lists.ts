"use server";


import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type {
  ActionButton,
  Award,
  Banner,
  DataResponse,
  EventItem,
  MediaItem,
  MenuProduct,
  OpeningHour,
  ProductCategory,
  ProjectLocation,
} from "./types";
import type { PaginatedPayload } from "./paginated-list-types";
import { actionError } from "@/utils/helpers/action-error";
import {
  type AwardScopeFilter,
  type EventWhenFilter,
  type MediaTypeFilter,
  type ProductTypeFilter,
  type PublishFilter,
  parseActionButtonListQuery,
  parseAwardListQuery,
  parseBannerListQuery,
  parseEventListQuery,
  parseLocationListQuery,
  parseMediaListQuery,
  parseMenuProductListQuery,
  parseOpeningHourListQuery,
  parseProductCategoryListQuery,
  type RawSearchParams,
  toListRequestParams,
} from "@/lib/project-list-query";

function emptyMeta(limit: number): NonNullable<DataResponse<never>["meta"]> {
  return {
    page: 1,
    limit,
    totalObjects: 0,
    totalPages: 1,
    hasPreviousPage: false,
    hasNextPage: false,
  };
}

function paginateInMemory<T>(items: T[], page: number, limit: number): { items: T[]; meta: NonNullable<DataResponse<T>["meta"]> } {
  const totalObjects = items.length;
  const totalPages = Math.max(1, Math.ceil(totalObjects / limit) || 1);
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * limit;
  const slice = items.slice(start, start + limit);
  return {
    items: slice,
    meta: {
      page: safePage,
      limit,
      totalObjects,
      totalPages,
      hasPreviousPage: safePage > 1,
      hasNextPage: safePage < totalPages,
    },
  };
}

async function getPage<T>(
  url: string,
  params: ReturnType<typeof toListRequestParams>,
): Promise<{ items: T[]; meta: NonNullable<DataResponse<T>["meta"]> }> {
  const response = await baseAxios.get<DataResponse<T>>(url, { params });
  const items = response.data.data ?? [];
  const meta = response.data.meta ?? emptyMeta(params.limit);
  return { items, meta };
}

async function getAllSorted<T>(
  url: string,
  opts: { query?: string; orderBy: string; order: "ASC" | "DESC" },
): Promise<T[]> {
  const response = await baseAxios.get<DataResponse<T>>(url, {
    params: {
      pagination: false,
      orderBy: opts.orderBy,
      order: opts.order,
      ...(opts.query ? { query: opts.query } : {}),
    },
  });
  return response.data.data ?? [];
}

async function fetchForReorder<T>(projectId: string, resource: string): ActionResponse<T[]> {
  try {
    const items = await getAllSorted<T>(`/admin/projects/${projectId}/${resource}`, { order: "ASC", orderBy: "sortOrder" });
    return { status: "success", data: items };
  } catch (error) {
    return actionError(error);
  }
}

export async function fetchProductCategoriesForReorder(projectId: string): ActionResponse<ProductCategory[]> {
  return fetchForReorder(projectId, "product-categories");
}

export async function fetchMenuProductsForReorder(projectId: string): ActionResponse<MenuProduct[]> {
  return fetchForReorder(projectId, "menu-products");
}

export async function fetchEventsForReorder(projectId: string): ActionResponse<EventItem[]> {
  return fetchForReorder(projectId, "events");
}

export async function fetchAwardsForReorder(projectId: string): ActionResponse<Award[]> {
  return fetchForReorder(projectId, "awards");
}

export async function fetchBannersForReorder(projectId: string): ActionResponse<Banner[]> {
  return fetchForReorder(projectId, "banners");
}

export async function fetchMediaForReorder(projectId: string): ActionResponse<MediaItem[]> {
  return fetchForReorder(projectId, "media");
}

export async function fetchActionButtonsForReorder(projectId: string): ActionResponse<ActionButton[]> {
  return fetchForReorder(projectId, "action-buttons");
}

export async function fetchLocationsForReorder(projectId: string): ActionResponse<ProjectLocation[]> {
  return fetchForReorder(projectId, "locations");
}

type ListQuery = Parameters<typeof toListRequestParams>[0];

/** Página de la API o, si hay filtros que la API no admite, la lista completa filtrada y paginada aquí. */
async function fetchFilteredPage<T>(
  url: string,
  query: ListQuery,
  filter: ((items: T[]) => T[]) | null,
): ActionResponse<PaginatedPayload<T>> {
  try {
    if (!filter) {
      return { status: "success", data: await getPage<T>(url, toListRequestParams(query)) };
    }
    const all = await getAllSorted<T>(url, query);
    return { status: "success", data: paginateInMemory(filter(all), query.page, query.limit) };
  } catch (error) {
    return actionError(error);
  }
}

/** Página de la API con sus propios filtros. */
async function fetchPage<T>(url: string, params: ReturnType<typeof toListRequestParams>): ActionResponse<PaginatedPayload<T>> {
  try {
    return { status: "success", data: await getPage<T>(url, params) };
  } catch (error) {
    return actionError(error);
  }
}

/** Filtro de publicación como parámetro de la API. */
function publishParam(publish: PublishFilter, name: "isPublished" | "isPublic" = "isPublished") {
  return publish === "all" ? {} : { [name]: publish === "published" };
}

function filterByPublish<T extends { isPublished?: boolean }>(list: T[], publish: PublishFilter): T[] {
  return publish === "all" ? list : list.filter((item) => Boolean(item.isPublished) === (publish === "published"));
}

function filterProductsList(
  list: MenuProduct[],
  publish: PublishFilter,
  productType: ProductTypeFilter,
  productCategory: string,
): MenuProduct[] {
  return filterByPublish(list, publish).filter(
    (p) =>
      (productType === "all" || p.type === productType) &&
      (productCategory === "all" || (p.categoryId ?? p.category?.id) === productCategory),
  );
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function isUpcoming(event: EventItem) {
  return Boolean(event.status !== "FINISHED" && event.startDate && new Date(event.startDate) >= startOfToday());
}

function isPast(event: EventItem) {
  const end = event.endDate || event.startDate;
  return event.status === "FINISHED" || Boolean(end && new Date(end) < new Date());
}

function filterEventsList(list: EventItem[], publish: PublishFilter, when: EventWhenFilter): EventItem[] {
  const events = filterByPublish(list, publish);
  if (when === "all") {
    return events;
  }
  if (when === "cancelled") {
    return events.filter((e) => e.status === "CANCELLED");
  }
  return events.filter((e) => e.status !== "CANCELLED" && (when === "upcoming" ? isUpcoming(e) : isPast(e)));
}

/** El filtro de logros, si lo hay, sustituye al de publicación. */
function filterAwardsList(list: Award[], publish: PublishFilter, award: AwardScopeFilter): Award[] {
  switch (award) {
    case "featured":
      return list.filter((a) => a.isFeatured);
    case "published":
      return filterByPublish(list, "published");
    case "drafts":
      return filterByPublish(list, "draft");
    default:
      return filterByPublish(list, publish);
  }
}

function filterMediaList(list: MediaItem[], publish: PublishFilter, mediaType: MediaTypeFilter): MediaItem[] {
  return list.filter(
    (item) =>
      (publish === "all" || Boolean(item.isPublic) === (publish === "published")) &&
      (mediaType === "all" || item.type === mediaType),
  );
}

export async function fetchBannersPage(
  projectId: string,
  rawSearchParams: RawSearchParams,
): ActionResponse<PaginatedPayload<Banner>> {
  const query = parseBannerListQuery(rawSearchParams);
  const filter = query.publish === "all" ? null : (items: Banner[]) => filterByPublish(items, query.publish);
  return fetchFilteredPage(`/admin/projects/${projectId}/banners`, query, filter);
}

export async function fetchProductCategoriesPage(
  projectId: string,
  rawSearchParams: RawSearchParams,
): ActionResponse<PaginatedPayload<ProductCategory>> {
  const query = parseProductCategoryListQuery(rawSearchParams);
  const { publish, catalogKind } = query;
  const filter = (items: ProductCategory[]) =>
    filterByPublish(items, publish).filter((item) => catalogKind === "all" || item.catalogKind === catalogKind);
  const isFiltered = publish !== "all" || catalogKind !== "all";
  return fetchFilteredPage(`/admin/projects/${projectId}/product-categories`, query, isFiltered ? filter : null);
}

export async function fetchMenuProductsPage(
  projectId: string,
  rawSearchParams: RawSearchParams,
): ActionResponse<PaginatedPayload<MenuProduct>> {
  const query = parseMenuProductListQuery(rawSearchParams);
  const { publish, productType, productCategory } = query;
  const filter = (items: MenuProduct[]) => filterProductsList(items, publish, productType, productCategory);
  const isFiltered = publish !== "all" || productType !== "all" || productCategory !== "all";
  return fetchFilteredPage(`/admin/projects/${projectId}/menu-products`, query, isFiltered ? filter : null);
}

export async function fetchEventsPage(
  projectId: string,
  rawSearchParams: RawSearchParams,
): ActionResponse<PaginatedPayload<EventItem>> {
  const query = parseEventListQuery(rawSearchParams);
  const { publish, when } = query;
  const filter = (items: EventItem[]) => filterEventsList(items, publish, when);
  return fetchFilteredPage(`/admin/projects/${projectId}/events`, query, publish !== "all" || when !== "all" ? filter : null);
}

export async function fetchAwardsPage(
  projectId: string,
  rawSearchParams: RawSearchParams,
): ActionResponse<PaginatedPayload<Award>> {
  const query = parseAwardListQuery(rawSearchParams);
  const { publish, award } = query;
  const filter = (items: Award[]) => filterAwardsList(items, publish, award);
  return fetchFilteredPage(`/admin/projects/${projectId}/awards`, query, publish !== "all" || award !== "all" ? filter : null);
}

export async function fetchMediaPage(
  projectId: string,
  rawSearchParams: RawSearchParams,
): ActionResponse<PaginatedPayload<MediaItem>> {
  const query = parseMediaListQuery(rawSearchParams);
  const result = await fetchPage<MediaItem>(`/admin/projects/${projectId}/media`, {
    ...toListRequestParams(query),
    ...(query.mediaType === "all" ? {} : { type: query.mediaType }),
    ...publishParam(query.publish, "isPublic"),
  });
  if (result.status === "error") {
    return result;
  }

  // El API ya soporta los filtros; este fallback conserva consistencia si algun entorno ignora query params booleanos/enums.
  const items = filterMediaList(result.data.items, query.publish, query.mediaType);
  return { status: "success", data: { items, meta: result.data.meta } };
}

export async function fetchActionButtonsPage(
  projectId: string,
  rawSearchParams: RawSearchParams,
): ActionResponse<PaginatedPayload<ActionButton>> {
  const query = parseActionButtonListQuery(rawSearchParams);
  return fetchPage(`/admin/projects/${projectId}/action-buttons`, {
    ...toListRequestParams(query),
    ...(query.actionType === "all" ? {} : { type: query.actionType }),
    ...publishParam(query.publish),
  });
}

const WEEK_DAYS: OpeningHour["day"][] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

export async function fetchOpeningHoursPage(
  projectId: string,
  rawSearchParams: RawSearchParams,
): ActionResponse<PaginatedPayload<OpeningHour>> {
  const parsed = parseOpeningHourListQuery(rawSearchParams);
  const url = `/admin/projects/${projectId}/opening-hours`;

  try {
    // El API ordena `day` como texto (viernes, lunes, sábado…): el orden de la semana se aplica aquí.
    if (parsed.orderBy === "day") {
      const all = await getAllSorted<OpeningHour>(url, { orderBy: "startTime", order: "ASC" });
      const filtered = all.filter(
        (hour) =>
          (parsed.day === "all" || hour.day === parsed.day) &&
          (parsed.publish === "all" || (hour.isPublished === true) === (parsed.publish === "published")),
      );
      const direction = parsed.order === "ASC" ? 1 : -1;
      filtered.sort((a, b) => direction * (WEEK_DAYS.indexOf(a.day) - WEEK_DAYS.indexOf(b.day)));
      return { status: "success", data: paginateInMemory(filtered, parsed.page, parsed.limit) };
    }

    const params = {
      ...toListRequestParams({ ...parsed, query: undefined }),
      ...(parsed.day === "all" ? {} : { day: parsed.day }),
      ...publishParam(parsed.publish),
    };
    return { status: "success", data: await getPage<OpeningHour>(url, params) };
  } catch (error) {
    return actionError(error);
  }
}

export async function fetchLocationsPage(
  projectId: string,
  rawSearchParams: RawSearchParams,
): ActionResponse<PaginatedPayload<ProjectLocation>> {
  const query = parseLocationListQuery(rawSearchParams);
  return fetchPage(`/admin/projects/${projectId}/locations`, { ...toListRequestParams(query), ...publishParam(query.publish) });
}
