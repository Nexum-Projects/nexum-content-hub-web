"use client";

import { Trophy } from "lucide-react";

import type { Award } from "@/app/actions/content";
import { deleteAward } from "@/app/actions/content/delete-entities";
import type { PaginatedPayload } from "@/app/actions/content/paginated-list-types";
import { featuredBadge, publishBadge } from "@/components/resource-lists/entity-badges";
import { ListDateGT } from "@/components/resource-lists/list-datetime-gt";
import { plainText } from "@/lib/plain-text";
import { AWARD_SORT_FIELDS } from "@/lib/project-list-query";

import { ContentListView, datedColumns, EMPTY_VALUE, LabeledValue, type ListColumn } from "./content-list-view";
import { PUBLISH_OPTIONS } from "./list-controls";
import { useListFilters } from "./use-list-filters";

const COLUMNS: ListColumn<Award>[] = [
  ...datedColumns<Award>(),
  { label: "Fecha premio", cell: (award) => <ListDateGT value={award.awardedAt} /> },
  { label: "Estado", cell: (award) => publishBadge(award.isPublished) },
  { label: "Destacado", cell: (award) => featuredBadge(award.isFeatured) ?? EMPTY_VALUE },
];

function awardDetails(award: Award) {
  return (
    <>
      <p className="text-xs text-muted-foreground">
        <LabeledValue label="Premio">
          <ListDateGT value={award.awardedAt} />
        </LabeledValue>
      </p>
      <div className="flex flex-wrap gap-1">
        {publishBadge(award.isPublished)}
        {featuredBadge(award.isFeatured)}
      </div>
    </>
  );
}

export function AwardsListClient({
  projectId,
  awards,
  meta,
  listError,
  createHref,
}: Readonly<{
  projectId: string;
  awards: Award[];
  meta: PaginatedPayload<Award>["meta"];
  listError?: string | null;
  createHref: string;
}>) {
  const basePath = `/dashboard/projects/${projectId}/awards`;
  const list = useListFilters({ basePath, filters: { pub: null, award: null }, sortFields: AWARD_SORT_FIELDS });

  return (
    <ContentListView
      basePath={basePath}
      cardDetails={awardDetails}
      columns={COLUMNS}
      empty={{
        actionHref: createHref,
        actionLabel: "Crear primer logro",
        description: "Destaca premios y reconocimientos de tu marca.",
        icon: Trophy,
      }}
      entityLabel="logros"
      filters={[
        { name: "pub", label: "Publicación", options: PUBLISH_OPTIONS },
        {
          name: "award",
          label: "Vista",
          options: [
            ["featured", "Destacados"],
            ["published", "Publicados"],
            ["drafts", "Borradores"],
          ],
        },
      ]}
      icon={Trophy}
      items={awards}
      list={list}
      listError={listError}
      meta={meta}
      mobileDetails={awardDetails}
      onDelete={(id) => deleteAward(projectId, id)}
      searchPlaceholder="Buscar por título, fuente o descripción…"
      subtitleOf={(award) => award.sourceName?.trim() || plainText(award.description, 90) || "Sin detalle"}
      titleColumn={{ field: "title", label: "Título" }}
      titleOf={(award) => award.title}
    />
  );
}
