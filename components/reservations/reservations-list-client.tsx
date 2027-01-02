"use client";

import Link from "next/link";

import type { PaginatedPayload } from "@/app/actions/content";
import { formatPrice } from "@/app/dashboard/projects/project-components";
import {
  EmptyRow,
  FilterSelect,
  ListError,
  ListFooter,
  ListToolbar,
  SortableHead,
  TableFrame,
} from "@/components/project-lists/list-controls";
import { useListFilters } from "@/components/project-lists/use-list-filters";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RESERVATION_SORT_FIELDS } from "@/lib/project-list-query";
import { formatCalendarDate, type ReservationListItem, shortTime } from "@/lib/reservations";

import { reservationStatusBadge } from "./reservation-badges";

const WHEN_OPTIONS = [
  ["past", "Anteriores"],
  ["any", "Todas las fechas"],
] as const;

const STATUS_OPTIONS = [
  ["CONFIRMED", "Confirmadas"],
  ["NEEDS_ATTENTION", "Requieren atención"],
  ["PENDING_PAYMENT", "Sin pagar"],
  ["CANCELLED", "Canceladas"],
] as const;

const EMPTY_TEXT = "Ninguna reserva coincide. Para ver días pasados, cambia el periodo en los filtros.";

function Statuses({ item }: Readonly<{ item: ReservationListItem }>) {
  return (
    <div className="flex flex-wrap gap-1">
      {reservationStatusBadge(item)}
      {item.paidTwice ? <Badge variant="destructive">Pagada dos veces</Badge> : null}
    </div>
  );
}

export function ReservationsListClient({
  projectId,
  reservations,
  meta,
  listError,
}: Readonly<{
  projectId: string;
  reservations: ReservationListItem[];
  meta: PaginatedPayload<ReservationListItem>["meta"];
  listError?: string | null;
}>) {
  const basePath = `/dashboard/projects/${projectId}/reservations`;
  const list = useListFilters({
    basePath,
    defaultOrderBy: "date",
    filters: { when: ["past", "any"], day: null, status: null },
    sortFields: RESERVATION_SORT_FIELDS,
  });
  const day = list.values.day === "all" ? "" : list.values.day;

  return (
    <div className="space-y-4">
      <ListError message={listError} />
      <ListToolbar list={list} placeholder="Buscar por código, nombre, correo o teléfono">
        <FilterSelect allLabel="De hoy en adelante" label="Periodo" list={list} name="when" options={WHEN_OPTIONS} />
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="reservation-day">
            Un día concreto
          </label>
          <Input
            className="h-9 rounded-lg text-sm"
            id="reservation-day"
            onChange={(event) => list.setFilter("day", event.target.value || "all")}
            type="date"
            value={day}
          />
        </div>
        <FilterSelect label="Estado" list={list} name="status" options={STATUS_OPTIONS} />
      </ListToolbar>

      <TableFrame className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <SortableHead field="date" label="Fecha" list={list} />
              <TableHead>Cliente</TableHead>
              <TableHead>Personas</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Código</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reservations.length === 0 && !listError ? <EmptyRow colSpan={6}>{EMPTY_TEXT}</EmptyRow> : null}
            {reservations.map((item) => (
              <TableRow className="text-sm" key={item.id}>
                <TableCell className="tabular-nums">
                  <p className="font-medium">{formatCalendarDate(item.date)}</p>
                  <p className="text-muted-foreground">{shortTime(item.startTime)}</p>
                </TableCell>
                <TableCell>
                  <p className="font-medium">{item.customerName}</p>
                  <p className="text-muted-foreground">{item.customerPhone}</p>
                </TableCell>
                <TableCell className="tabular-nums">{item.partySize}</TableCell>
                <TableCell className="tabular-nums">{formatPrice(item.totalCents)}</TableCell>
                <TableCell>
                  <Statuses item={item} />
                </TableCell>
                <TableCell>
                  <Link className="font-mono font-medium text-primary hover:underline" href={`${basePath}/${item.id}`}>
                    {item.code}
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableFrame>

      <ul className="space-y-3 md:hidden">
        {reservations.length === 0 && !listError ? <li className="py-8 text-center text-sm text-muted-foreground">{EMPTY_TEXT}</li> : null}
        {reservations.map((item) => (
          <li key={item.id}>
            <Link className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={`${basePath}/${item.id}`}>
              <Card className="space-y-2 rounded-xl border border-border p-4 text-sm shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium tabular-nums">
                    {formatCalendarDate(item.date)}, {shortTime(item.startTime)}
                  </p>
                  <span className="font-mono text-muted-foreground">{item.code}</span>
                </div>
                <p>
                  {item.customerName} · {item.partySize} {item.partySize === 1 ? "persona" : "personas"} · {formatPrice(item.totalCents)}
                </p>
                <Statuses item={item} />
              </Card>
            </Link>
          </li>
        ))}
      </ul>

      <ListFooter entityLabel="reservas" list={list} meta={meta} />
    </div>
  );
}
