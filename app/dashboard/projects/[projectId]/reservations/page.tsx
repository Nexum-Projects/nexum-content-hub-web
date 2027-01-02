import { Settings } from "lucide-react";
import Link from "next/link";

import { fetchReservationsPage } from "@/app/actions/content/reservations";
import { ReservationsListClient } from "@/components/reservations/reservations-list-client";
import { Button } from "@/components/ui/button";
import { DEFAULT_LIST_LIMIT, type RawSearchParams } from "@/lib/project-list-query";

const EMPTY_PAGE = {
  items: [],
  meta: { page: 1, limit: DEFAULT_LIST_LIMIT, totalObjects: 0, totalPages: 1, hasPreviousPage: false, hasNextPage: false },
};

export default async function ReservationsPage({
  params,
  searchParams,
}: Readonly<{ params: Promise<{ projectId: string }>; searchParams: Promise<RawSearchParams> }>) {
  const { projectId } = await params;
  const result = await fetchReservationsPage(projectId, await searchParams);
  const { items, meta } = result.status === "success" ? result.data : EMPTY_PAGE;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reservas</h1>
          <p className="mt-1 text-sm text-muted-foreground">Las que requieren atención están pagadas, pero no se pudieron confirmar solas.</p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/dashboard/projects/${projectId}/reservations/settings`}>
            <Settings className="h-4 w-4" />
            Configuración
          </Link>
        </Button>
      </div>
      <ReservationsListClient
        listError={result.status === "error" ? result.errors[0]?.message : null}
        meta={meta}
        projectId={projectId}
        reservations={items}
      />
    </div>
  );
}
