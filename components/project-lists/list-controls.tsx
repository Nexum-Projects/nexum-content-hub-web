"use client";

import { LayoutGrid, PanelLeft, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ListPaginationFooter, type ListMeta } from "@/components/resource-lists/list-pagination-footer";
import { ResourceFiltersSheet } from "@/components/resource-lists/resource-filters-sheet";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/radix-select";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

import { SortHeaderButton } from "./sort-header-button";
import type { ListFilters } from "./use-list-filters";

const SEARCH_DELAY_MS = 250;

type FilterOption = readonly [value: string, label: string];

export const PUBLISH_OPTIONS: readonly FilterOption[] = [
  ["published", "Publicado"],
  ["draft", "Borrador"],
];

export function ListError({ message }: Readonly<{ message?: string | null }>) {
  return message ? (
    <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{message}</p>
  ) : null;
}

function ListSearch({ list, placeholder }: Readonly<{ list: ListFilters; placeholder: string }>) {
  const { pushParams, query } = list;
  const [draft, setDraft] = useState(query);
  const inputRef = useRef<HTMLInputElement>(null);
  const caretRef = useRef<number | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => setDraft(query), 0);
    return () => clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    if (draft.trim() === query.trim()) {
      return;
    }
    const timeout = setTimeout(() => pushParams({ query: draft.trim() ? draft : null }), SEARCH_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [draft, pushParams, query]);

  // Al cambiar la búsqueda, el listado se recarga y el campo pierde el foco.
  useEffect(() => {
    const input = inputRef.current;
    if (!input || document.activeElement === input) {
      return;
    }
    input.focus({ preventScroll: true });
    if (caretRef.current !== null) {
      input.setSelectionRange(caretRef.current, caretRef.current);
    }
  }, [query]);

  return (
    <div className="relative max-w-md flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        className="h-9 rounded-lg pl-9 text-sm"
        onChange={(event) => {
          caretRef.current = event.currentTarget.selectionStart;
          setDraft(event.target.value);
        }}
        placeholder={placeholder}
        ref={inputRef}
        value={draft}
      />
    </div>
  );
}

/** Barra del listado. Con `heading` muestra ese texto en lugar del buscador. */
export function ListToolbar({
  list,
  placeholder = "",
  heading,
  actions,
  children,
}: Readonly<{
  list: ListFilters;
  placeholder?: string;
  heading?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}>) {
  const filters = (
    <ResourceFiltersSheet activeFiltersCount={list.activeFiltersCount} onClear={list.clearFilters}>
      <div className="space-y-4">{children}</div>
    </ResourceFiltersSheet>
  );

  return (
    <Card className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        {heading ?? <ListSearch list={list} placeholder={placeholder} />}
        {actions ? (
          <div className="flex flex-wrap gap-2">
            {filters}
            {actions}
          </div>
        ) : (
          filters
        )}
      </div>
    </Card>
  );
}

export function FilterSelect({
  list,
  name,
  label,
  options,
  allLabel = "Todos",
}: Readonly<{ list: ListFilters; name: string; label: string; options: readonly FilterOption[]; allLabel?: string }>) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <Select disabled={list.isPending} onValueChange={(value) => list.setFilter(name, value)} value={list.values[name]}>
        <SelectTrigger aria-label={label} className="h-9 rounded-lg text-sm">
          <SelectValue placeholder={allLabel} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{allLabel}</SelectItem>
          {options.map(([value, text]) => (
            <SelectItem key={value} value={value}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function SortableHead({
  list,
  field,
  label,
  className,
}: Readonly<{ list: ListFilters; field: string; label: string; className?: string }>) {
  return (
    <TableHead className={className}>
      <SortHeaderButton
        currentOrder={list.order}
        currentOrderBy={list.orderBy}
        field={field}
        label={label}
        onSort={list.sortBy}
      />
    </TableHead>
  );
}

export function EmptyRow({
  colSpan,
  children = "Sin resultados con los filtros actuales.",
}: Readonly<{ colSpan: number; children?: React.ReactNode }>) {
  return (
    <TableRow>
      <TableCell className="h-28 text-center text-muted-foreground" colSpan={colSpan}>
        {children}
      </TableCell>
    </TableRow>
  );
}

const VIEWS = {
  table: { icon: PanelLeft, label: "Tabla" },
  cards: { icon: LayoutGrid, label: "Tarjetas" },
  grid: { icon: LayoutGrid, label: "Galería" },
};

/** Pestañas de las vistas del listado, en el orden recibido. La primera es la inicial. */
export function ListViews({ views }: Readonly<{ views: readonly (readonly [keyof typeof VIEWS, React.ReactNode])[] }>) {
  return (
    <Tabs className="w-full" defaultValue={views[0][0]}>
      <TabsList className="h-9 rounded-lg bg-muted/80 p-1">
        {views.map(([view]) => {
          const { icon: Icon, label } = VIEWS[view];
          return (
            <TabsTrigger className="gap-1.5 rounded-md text-sm" key={view} value={view}>
              <Icon className="h-3.5 w-3.5" />
              {label}
            </TabsTrigger>
          );
        })}
      </TabsList>
      {views.map(([view, content]) => (
        <TabsContent className="mt-4" key={view} value={view}>
          {content}
        </TabsContent>
      ))}
    </Tabs>
  );
}

export function TableFrame({ className, children }: Readonly<{ className?: string; children: React.ReactNode }>) {
  return <div className={cn("overflow-x-auto rounded-xl border border-border", className)}>{children}</div>;
}

export function ListFooter({ list, meta, entityLabel }: Readonly<{ list: ListFilters; meta: ListMeta; entityLabel: string }>) {
  return (
    <ListPaginationFooter
      entityLabel={entityLabel}
      isPending={list.isPending}
      meta={meta}
      onLimitChange={(limit) => list.pushParams({ limit: String(limit) })}
      onPageChange={(page) => list.pushParams({ page: String(page) })}
    />
  );
}
