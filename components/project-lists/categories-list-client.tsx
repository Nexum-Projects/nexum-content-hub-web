"use client";

import { Tags } from "lucide-react";

import type { ProductCategory } from "@/app/actions/content";
import { deleteProductCategory } from "@/app/actions/content/delete-entities";
import type { PaginatedPayload } from "@/app/actions/content/paginated-list-types";
import { productTypeBadge, publishBadge } from "@/components/resource-lists/entity-badges";
import { ListDateTimeGT } from "@/components/resource-lists/list-datetime-gt";
import { ListEmptyState } from "@/components/resource-lists/list-empty-state";
import { ResourceRowActions } from "@/components/resource-lists/resource-row-actions";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MENU_PRODUCT_TYPE_LABELS, MENU_PRODUCT_TYPES, humanizeMenuSection } from "@/lib/menu-product-type";
import { PRODUCT_CATEGORY_SORT_FIELDS } from "@/lib/project-list-query";

import { EmptyRow, FilterSelect, ListError, ListFooter, ListToolbar, PUBLISH_OPTIONS, SortableHead, TableFrame } from "./list-controls";
import { useListFilters } from "./use-list-filters";

export function CategoriesListClient({
  projectId,
  categories,
  meta,
  listError,
  createHref,
}: Readonly<{
  projectId: string;
  categories: ProductCategory[];
  meta: PaginatedPayload<ProductCategory>["meta"];
  listError?: string | null;
  createHref: string;
}>) {
  const basePath = `/dashboard/projects/${projectId}/categories`;
  const list = useListFilters({ basePath, filters: { pub: null, ptype: null }, sortFields: PRODUCT_CATEGORY_SORT_FIELDS });

  if (!listError && meta.totalObjects === 0 && list.activeFiltersCount === 0) {
    return (
      <ListEmptyState
        actionHref={createHref}
        actionLabel="Crear primera categoría"
        description="Organiza el menú y la mercancía con categorías por catálogo."
        icon={Tags}
        title="Aún no hay categorías"
      />
    );
  }

  return (
    <div className="space-y-4">
      <ListError message={listError} />
      <ListToolbar list={list} placeholder="Buscar por nombre o slug…">
        <FilterSelect label="Estado" list={list} name="pub" options={PUBLISH_OPTIONS} />
        <FilterSelect
          label="Catálogo"
          list={list}
          name="ptype"
          options={MENU_PRODUCT_TYPES.map((kind) => [kind, MENU_PRODUCT_TYPE_LABELS[kind]] as const)}
        />
      </ListToolbar>

      <TableFrame>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <SortableHead field="name" label="Nombre" list={list} />
              <TableHead>Catálogo</TableHead>
              <TableHead>Estado</TableHead>
              <SortableHead field="updatedAt" label="Actualizado" list={list} />
              <TableHead className="w-24 text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.length === 0 ? <EmptyRow colSpan={5}>No hay resultados con esos filtros.</EmptyRow> : null}
            {categories.map((item) => {
              const editHref = `${basePath}/${item.id}/edit`;
              return (
                <TableRow key={item.id}>
                  <TableCell>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{item.slug}</p>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      {productTypeBadge(item.catalogKind)}
                      {item.catalogKind === "MENU_ITEM" && item.menuSection ? (
                        <p className="text-xs text-muted-foreground">{humanizeMenuSection(item.menuSection)}</p>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>{publishBadge(item.isPublished)}</TableCell>
                  <TableCell>
                    <ListDateTimeGT value={item.updatedAt} />
                  </TableCell>
                  <TableCell className="text-right">
                    <ResourceRowActions
                      deleteConfirmMessage="La categoría se desactiva. Los productos no se borran."
                      editHref={editHref}
                      onDelete={() => deleteProductCategory(projectId, item.id)}
                      viewHref={editHref}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableFrame>

      <ListFooter entityLabel="categorías" list={list} meta={meta} />
    </div>
  );
}
