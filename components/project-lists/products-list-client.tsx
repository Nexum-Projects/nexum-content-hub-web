"use client";

import { ImageIcon, UtensilsCrossed } from "lucide-react";

import type { MenuProduct, ProductCategory } from "@/app/actions/content";
import { deleteMenuProduct } from "@/app/actions/content/delete-entities";
import type { PaginatedPayload } from "@/app/actions/content/paginated-list-types";
import { formatPrice } from "@/app/dashboard/projects/project-components";
import { featuredBadge, productCategoryBadge, productTypeBadge, publishBadge } from "@/components/resource-lists/entity-badges";
import { MENU_PRODUCT_TYPE_LABELS, MENU_PRODUCT_TYPES, humanizeProductMeasurementUnit } from "@/lib/menu-product-type";
import { plainText } from "@/lib/plain-text";
import { MENU_PRODUCT_SORT_FIELDS } from "@/lib/project-list-query";

import { ContentListView, datedColumns, EMPTY_VALUE, type ListColumn } from "./content-list-view";
import { PUBLISH_OPTIONS } from "./list-controls";
import { useListFilters } from "./use-list-filters";

const NUMBER_CELL = "text-muted-foreground tabular-nums";

function formatMeasurement({ measurementUnit, measurementValue }: MenuProduct) {
  if (!Number.isFinite(measurementValue) || !measurementUnit) {
    return null;
  }
  return `${measurementValue} ${humanizeProductMeasurementUnit(measurementUnit)}`;
}

function typeBadges(product: MenuProduct, categories: ProductCategory[]) {
  return (
    <>
      {productTypeBadge(product.type)}
      {productCategoryBadge({
        category: product.category ?? categories.find((category) => category.id === product.categoryId) ?? null,
        menuCategory: product.menuCategory,
      })}
    </>
  );
}

function typeCell(product: MenuProduct, categories: ProductCategory[]) {
  return <div className="flex flex-wrap gap-1">{typeBadges(product, categories)}</div>;
}

function productDetails(product: MenuProduct, categories: ProductCategory[], textClassName: string) {
  const measurement = formatMeasurement(product);
  return (
    <>
      <div className="flex flex-wrap gap-1">
        {typeBadges(product, categories)}
        {publishBadge(product.isPublished)}
        {featuredBadge(product.isFeatured)}
      </div>
      <p className={textClassName}>{formatPrice(product.priceCents)}</p>
      {measurement ? <p className={textClassName}>{measurement}</p> : null}
    </>
  );
}

export function ProductsListClient({
  projectId,
  products,
  meta,
  listError,
  createHref,
  categories,
}: Readonly<{
  projectId: string;
  products: MenuProduct[];
  meta: PaginatedPayload<MenuProduct>["meta"];
  listError?: string | null;
  createHref: string;
  categories: ProductCategory[];
}>) {
  const basePath = `/dashboard/projects/${projectId}/products`;
  const list = useListFilters({
    basePath,
    filters: { pub: null, ptype: null, pcat: null },
    sortFields: MENU_PRODUCT_SORT_FIELDS,
  });

  const columns: ListColumn<MenuProduct>[] = [
    { label: "Tipo", cell: (product) => typeCell(product, categories) },
    { label: "Precio", field: "priceCents", className: NUMBER_CELL, cell: (product) => formatPrice(product.priceCents) },
    { label: "Medida", className: NUMBER_CELL, cell: formatMeasurement },
    { label: "Estado", cell: (product) => publishBadge(product.isPublished) },
    { label: "Destacado", cell: (product) => featuredBadge(product.isFeatured) ?? EMPTY_VALUE },
    ...datedColumns<MenuProduct>(),
  ];

  return (
    <ContentListView
      basePath={basePath}
      cardDetails={(product) => productDetails(product, categories, "text-sm text-muted-foreground")}
      columns={columns}
      empty={{
        actionHref: createHref,
        actionLabel: "Crear primer producto",
        description: "Añade platos y bebidas al menú digital de tu proyecto.",
        icon: UtensilsCrossed,
      }}
      entityLabel="productos"
      filters={[
        { name: "pub", label: "Estado", options: PUBLISH_OPTIONS },
        {
          name: "ptype",
          label: "Tipo",
          options: MENU_PRODUCT_TYPES.map((type) => [type, MENU_PRODUCT_TYPE_LABELS[type]] as const),
        },
        {
          name: "pcat",
          label: "Categoría de menú",
          allLabel: "Todas",
          options: categories.map((category) => [category.id, category.name] as const),
        },
      ]}
      icon={ImageIcon}
      items={products}
      list={list}
      listError={listError}
      meta={meta}
      mobileDetails={(product) => productDetails(product, categories, "text-xs text-muted-foreground")}
      onDelete={(id) => deleteMenuProduct(projectId, id)}
      searchPlaceholder="Buscar por nombre, slug o descripción…"
      subtitleOf={(product) => product.slug?.trim() || plainText(product.description, 90) || "Sin detalle"}
      titleColumn={{ field: "name", label: "Nombre" }}
      titleOf={(product) => product.name}
    />
  );
}
