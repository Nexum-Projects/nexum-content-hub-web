"use client";

import type { LucideIcon } from "lucide-react";

import type { ActionResponse } from "@/app/actions/types";
import { ListEmptyState } from "@/components/resource-lists/list-empty-state";
import { ListDateTimeGT } from "@/components/resource-lists/list-datetime-gt";
import { ListThumbnail, listPlaceholderGradientClass } from "@/components/resource-lists/list-thumbnail";
import { ResourceRowActions } from "@/components/resource-lists/resource-row-actions";
import type { ListMeta } from "@/components/resource-lists/list-pagination-footer";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

import { EmptyRow, FilterSelect, ListError, ListFooter, ListToolbar, ListViews, SortableHead, TableFrame } from "./list-controls";
import type { ListFilters } from "./use-list-filters";

/** Columna de la tabla. Con `field` se puede ordenar por ella. */
export type ListColumn<T> = {
  label: string;
  field?: string;
  headClassName?: string;
  className?: string;
  cell: (item: T) => React.ReactNode;
};

export const EMPTY_VALUE = <span className="text-muted-foreground tabular-nums">—</span>;

type Dated = { createdAt?: string | null; updatedAt?: string | null };

export function datedColumns<T extends Dated>(): ListColumn<T>[] {
  return [
    { label: "Creación", field: "createdAt", cell: (item) => <ListDateTimeGT value={item.createdAt} /> },
    { label: "Actualización", field: "updatedAt", cell: (item) => <ListDateTimeGT value={item.updatedAt} /> },
  ];
}

export function LabeledValue({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
  return (
    <>
      <span className="font-medium text-foreground/80">{label}:</span> {children}
    </>
  );
}

function ItemDates({ item, updatedLabel, className }: Readonly<{ item: Dated; updatedLabel: string; className: string }>) {
  return (
    <div className={cn("grid text-[11px] text-muted-foreground", className)}>
      <span>
        <LabeledValue label="Creación">
          <ListDateTimeGT value={item.createdAt} />
        </LabeledValue>
      </span>
      <span>
        <LabeledValue label={updatedLabel}>
          <ListDateTimeGT value={item.updatedAt} />
        </LabeledValue>
      </span>
    </div>
  );
}

/** Listado de contenido con imagen: tabla, tarjetas en el móvil y vista de tarjetas. */
export function ContentListView<T extends Dated & { id: string; imageUrl?: string | null }>({
  list,
  basePath,
  items,
  meta,
  listError,
  entityLabel,
  searchPlaceholder,
  filters,
  empty,
  icon: Icon,
  titleOf,
  subtitleOf,
  titleColumn,
  titleExtra,
  columns,
  onDelete,
  mobileDetails,
  cardDetails,
}: Readonly<{
  list: ListFilters;
  basePath: string;
  items: T[];
  meta: ListMeta;
  listError?: string | null;
  entityLabel: string;
  searchPlaceholder: string;
  filters: readonly Omit<React.ComponentProps<typeof FilterSelect>, "list">[];
  empty: Omit<React.ComponentProps<typeof ListEmptyState>, "title">;
  /** Icono de las tarjetas sin imagen. */
  icon: LucideIcon;
  titleOf: (item: T) => string;
  subtitleOf: (item: T) => string;
  titleColumn: { label: string; field: string };
  titleExtra?: (item: T) => React.ReactNode;
  columns: readonly ListColumn<T>[];
  onDelete: (id: string) => ActionResponse<null>;
  mobileDetails: (item: T) => React.ReactNode;
  cardDetails: (item: T) => React.ReactNode;
}>) {
  if (!listError && meta.totalObjects === 0 && list.activeFiltersCount === 0) {
    return <ListEmptyState {...empty} title="Aún no hay registros" />;
  }

  const actionsFor = (item: T) => (
    <ResourceRowActions
      editHref={`${basePath}/${item.id}/edit`}
      onDelete={() => onDelete(item.id)}
      viewHref={`${basePath}/${item.id}`}
    />
  );

  const table = (
    <>
      <TableFrame className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[100px]">Vista</TableHead>
              <SortableHead list={list} {...titleColumn} />
              {columns.map(({ label, field, headClassName }) =>
                field ? (
                  <SortableHead className={headClassName} field={field} key={label} label={label} list={list} />
                ) : (
                  <TableHead className={headClassName} key={label}>
                    {label}
                  </TableHead>
                ),
              )}
              <TableHead className="w-[120px] text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? <EmptyRow colSpan={columns.length + 3} /> : null}
            {items.map((item) => (
              <TableRow className="text-sm" key={item.id}>
                <TableCell>
                  <ListThumbnail alt={titleOf(item)} seed={item.id} src={item.imageUrl} />
                </TableCell>
                <TableCell>
                  <p className="font-medium text-foreground">{titleOf(item)}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{subtitleOf(item)}</p>
                  {titleExtra?.(item)}
                </TableCell>
                {columns.map(({ label, className, cell }) => (
                  <TableCell className={className} key={label}>
                    {cell(item)}
                  </TableCell>
                ))}
                <TableCell className="text-right">{actionsFor(item)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableFrame>

      <div className="space-y-3 md:hidden">
        {items.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Sin resultados.</p> : null}
        {items.map((item) => (
          <Card className="rounded-xl border border-border bg-card p-4 shadow-sm" key={item.id}>
            <div className="flex gap-3">
              <ListThumbnail alt={titleOf(item)} seed={item.id} src={item.imageUrl} />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-medium leading-snug">{titleOf(item)}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{subtitleOf(item)}</p>
                {titleExtra?.(item)}
                {mobileDetails(item)}
                <ItemDates className="grid-cols-2 gap-x-2 gap-y-0.5 border-t border-border pt-2" item={item} updatedLabel="Actual." />
              </div>
            </div>
            <div className="mt-3 flex justify-end border-t border-border pt-3">{actionsFor(item)}</div>
          </Card>
        ))}
      </div>
    </>
  );

  const cards = (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.length === 0 ? (
        <p className="col-span-full py-8 text-center text-sm text-muted-foreground">Sin resultados.</p>
      ) : null}
      {items.map((item) => (
        <Card className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm" key={item.id}>
          <div
            className={cn(
              "relative aspect-video w-full overflow-hidden",
              item.imageUrl
                ? "bg-muted"
                : ["flex items-center justify-center text-white/90", listPlaceholderGradientClass(item.id)],
            )}
          >
            {item.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img alt="" className="h-full w-full object-cover" src={item.imageUrl} />
            ) : (
              <Icon aria-hidden className="h-10 w-10 opacity-90 drop-shadow-sm" />
            )}
          </div>
          <div className="flex flex-1 flex-col gap-2 p-4">
            <p className="line-clamp-2 font-medium leading-snug">{titleOf(item)}</p>
            {titleExtra?.(item)}
            {cardDetails(item)}
            <ItemDates className="grid-cols-1 gap-0.5 sm:grid-cols-2" item={item} updatedLabel="Actualización" />
            <div className="mt-auto flex justify-end border-t border-border pt-3">{actionsFor(item)}</div>
          </div>
        </Card>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <ListError message={listError} />
      <ListToolbar list={list} placeholder={searchPlaceholder}>
        {filters.map((filter) => (
          <FilterSelect key={filter.name} list={list} {...filter} />
        ))}
      </ListToolbar>
      <ListViews
        views={[
          ["table", table],
          ["cards", cards],
        ]}
      />
      <ListFooter entityLabel={entityLabel} list={list} meta={meta} />
    </div>
  );
}
