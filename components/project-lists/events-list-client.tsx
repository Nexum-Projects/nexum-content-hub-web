"use client";

import { CalendarRange, ImageIcon } from "lucide-react";

import type { EventItem } from "@/app/actions/content";
import { deleteEvent } from "@/app/actions/content/delete-entities";
import type { PaginatedPayload } from "@/app/actions/content/paginated-list-types";
import { eventStatusBadge, featuredBadge, publishBadge } from "@/components/resource-lists/entity-badges";
import { ListDateTimeGT } from "@/components/resource-lists/list-datetime-gt";
import { plainText } from "@/lib/plain-text";
import { EVENT_SORT_FIELDS } from "@/lib/project-list-query";

import { ContentListView, datedColumns, EMPTY_VALUE, LabeledValue, type ListColumn } from "./content-list-view";
import { PUBLISH_OPTIONS } from "./list-controls";
import { useListFilters } from "./use-list-filters";

const endDate = (event: EventItem) => (event.endDate?.trim() ? <ListDateTimeGT value={event.endDate} /> : EMPTY_VALUE);

const COLUMNS: ListColumn<EventItem>[] = [
  {
    label: "Fecha de inicio",
    field: "startDate",
    headClassName: "min-w-[10rem]",
    cell: (event) => <ListDateTimeGT value={event.startDate} />,
  },
  { label: "Fecha de fin", field: "endDate", headClassName: "min-w-[10rem]", cell: endDate },
  { label: "Estado", headClassName: "min-w-[8.5rem]", cell: (event) => eventStatusBadge(event.status) },
  { label: "Publicado", headClassName: "min-w-[8.5rem]", cell: (event) => publishBadge(event.isPublished) },
  {
    label: "Destacado",
    headClassName: "min-w-[7rem]",
    cell: (event) => featuredBadge(event.isFeatured) ?? EMPTY_VALUE,
  },
  ...datedColumns<EventItem>(),
];

function StatusField({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

const details = (statusClassName: string) =>
  function EventDetails(event: EventItem) {
    return (
      <>
        <p className="text-xs text-muted-foreground">
          <LabeledValue label="Fecha de inicio">
            <ListDateTimeGT value={event.startDate} />
          </LabeledValue>
        </p>
        <p className="text-xs text-muted-foreground">
          <LabeledValue label="Fecha de fin">{endDate(event)}</LabeledValue>
        </p>
        <div className={statusClassName}>
          <StatusField label="Estado">{eventStatusBadge(event.status)}</StatusField>
          <StatusField label="Publicado">{publishBadge(event.isPublished)}</StatusField>
          <StatusField label="Destacado">
            {featuredBadge(event.isFeatured) ?? <span className="text-sm text-muted-foreground">—</span>}
          </StatusField>
        </div>
      </>
    );
  };

const mobileDetails = details("grid grid-cols-2 gap-2 border-t border-border pt-2");
const cardDetails = details("grid grid-cols-2 gap-2 sm:grid-cols-3");

export function EventsListClient({
  projectId,
  events,
  meta,
  listError,
  createHref,
}: Readonly<{
  projectId: string;
  events: EventItem[];
  meta: PaginatedPayload<EventItem>["meta"];
  listError?: string | null;
  createHref: string;
}>) {
  const basePath = `/dashboard/projects/${projectId}/events`;
  const list = useListFilters({ basePath, filters: { pub: null, when: null }, sortFields: EVENT_SORT_FIELDS });

  return (
    <ContentListView
      basePath={basePath}
      cardDetails={cardDetails}
      columns={COLUMNS}
      empty={{
        actionHref: createHref,
        actionLabel: "Crear primer evento",
        description: "Programa eventos y muéstralos en tu sitio.",
        icon: CalendarRange,
      }}
      entityLabel="eventos"
      filters={[
        { name: "pub", label: "Publicación", options: PUBLISH_OPTIONS },
        {
          name: "when",
          label: "Calendario",
          options: [
            ["upcoming", "Próximos"],
            ["past", "Pasados"],
            ["cancelled", "Cancelados"],
          ],
        },
      ]}
      icon={ImageIcon}
      items={events}
      list={list}
      listError={listError}
      meta={meta}
      mobileDetails={mobileDetails}
      onDelete={(id) => deleteEvent(projectId, id)}
      searchPlaceholder="Buscar por título, ubicación, slug…"
      subtitleOf={(event) => event.location?.fullAddress?.trim() || plainText(event.description, 80) || "Sin detalle"}
      titleColumn={{ field: "title", label: "Título" }}
      titleOf={(event) => event.title}
    />
  );
}
