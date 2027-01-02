"use client";

import { ImageIcon } from "lucide-react";

import type { Banner } from "@/app/actions/content";
import { deleteBanner } from "@/app/actions/content/delete-entities";
import type { PaginatedPayload } from "@/app/actions/content/paginated-list-types";
import { publishBadge } from "@/components/resource-lists/entity-badges";
import { plainText } from "@/lib/plain-text";
import { BANNER_SORT_FIELDS } from "@/lib/project-list-query";
import { humanizeBannerButtonVariant } from "@/utils/helpers/humanize-enum";

import { ContentListView, datedColumns, type ListColumn } from "./content-list-view";
import { PUBLISH_OPTIONS } from "./list-controls";
import { useListFilters } from "./use-list-filters";

const SNIPPET_LENGTH = 90;

const COLUMNS: ListColumn<Banner>[] = [
  { label: "Estado", cell: (banner) => publishBadge(banner.isPublished) },
  ...datedColumns<Banner>(),
];

function snippet(banner: Banner) {
  const text = plainText(banner.description, Infinity).replace(/\s+/g, " ");
  return text.length <= SNIPPET_LENGTH ? text : `${text.slice(0, SNIPPET_LENGTH)}…`;
}

function buttonsSummary({ buttons }: Banner) {
  if (!buttons?.length) {
    return null;
  }
  return (
    <p className="mt-1 text-[11px] text-muted-foreground">
      <span className="font-medium text-foreground/70">Botones:</span>{" "}
      {buttons
        .toSorted((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map((button) => humanizeBannerButtonVariant(button.variant))
        .join(" · ")}
    </p>
  );
}

function bannerDetails(banner: Banner) {
  return <div className="flex flex-wrap gap-1">{publishBadge(banner.isPublished)}</div>;
}

export function BannersListClient({
  projectId,
  banners,
  meta,
  listError,
  createHref,
}: Readonly<{
  projectId: string;
  banners: Banner[];
  meta: PaginatedPayload<Banner>["meta"];
  listError?: string | null;
  createHref: string;
}>) {
  const basePath = `/dashboard/projects/${projectId}/banners`;
  const list = useListFilters({ basePath, filters: { pub: null }, sortFields: BANNER_SORT_FIELDS });

  return (
    <ContentListView
      basePath={basePath}
      cardDetails={bannerDetails}
      columns={COLUMNS}
      empty={{
        actionHref: createHref,
        actionLabel: "Crear primer banner",
        description: "Crea un banner para mostrarlo en la landing de tu proyecto.",
        icon: ImageIcon,
      }}
      entityLabel="banners"
      filters={[{ name: "pub", label: "Estado", options: PUBLISH_OPTIONS }]}
      icon={ImageIcon}
      items={banners}
      list={list}
      listError={listError}
      meta={meta}
      mobileDetails={bannerDetails}
      onDelete={(id) => deleteBanner(projectId, id)}
      searchPlaceholder="Buscar por título o descripción…"
      subtitleOf={(banner) => snippet(banner) || "Sin descripción"}
      titleColumn={{ field: "title", label: "Título" }}
      titleExtra={buttonsSummary}
      titleOf={(banner) => banner.title}
    />
  );
}
