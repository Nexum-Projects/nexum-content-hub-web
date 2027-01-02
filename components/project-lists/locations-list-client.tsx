"use client";

import { useState } from "react";
import { Edit, Eye, MapPin } from "lucide-react";

import type { PaginatedPayload, ProjectLocation } from "@/app/actions/content";
import { deactivateLocation, publishLocation, unpublishLocation } from "@/app/actions/content";
import { WriteOnly } from "@/components/app/project-permissions";
import { DataTableRowActions } from "@/components/resource-lists/data-table-row-actions";
import { publishBadge } from "@/components/resource-lists/entity-badges";
import { ListDateTimeGT } from "@/components/resource-lists/list-datetime-gt";
import { ListThumbnail } from "@/components/resource-lists/list-thumbnail";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LOCATION_SORT_FIELDS } from "@/lib/project-list-query";

import { DeactivateDialog, PublishMenuItems } from "./entity-dialogs";
import { EmptyRow, FilterSelect, ListError, ListFooter, ListToolbar, PUBLISH_OPTIONS, SortableHead, TableFrame } from "./list-controls";
import { LocationFormDialog } from "./location-form-dialog";
import { useEntityAction } from "./use-entity-action";
import { useListFilters } from "./use-list-filters";

type DialogState = { editing: ProjectLocation | null; open: boolean; formKey: number };

export function LocationsListClient({
  listError,
  locations,
  meta,
  projectId,
}: Readonly<{
  listError?: string | null;
  locations: ProjectLocation[];
  meta: PaginatedPayload<ProjectLocation>["meta"];
  projectId: string;
}>) {
  const basePath = `/dashboard/projects/${projectId}/locations`;
  const list = useListFilters({ basePath, filters: { pub: null }, sortFields: LOCATION_SORT_FIELDS });
  const [dialog, setDialog] = useState<DialogState>({ editing: null, open: false, formKey: 0 });
  const [confirmDeactivate, setConfirmDeactivate] = useState<ProjectLocation | null>(null);
  const { pending: saving, runAction } = useEntityAction();
  const [handledEditId, setHandledEditId] = useState<string | null>(null);
  const editId = list.searchParams.get("edit");

  const openDialog = (editing: ProjectLocation | null) =>
    setDialog((current) => ({ editing, open: true, formKey: current.formKey + 1 }));

  // `?edit=<id>` abre el formulario de esa ubicación una sola vez.
  const toEdit = editId === handledEditId ? undefined : locations.find((location) => location.id === editId);
  if (toEdit) {
    setHandledEditId(editId);
    openDialog(toEdit);
  }

  return (
    <div className="space-y-4">
      <ListError message={listError} />
      <ListToolbar
        actions={
          <WriteOnly>
            <Button onClick={() => openDialog(null)} type="button">
              <MapPin className="h-4 w-4" />
              Nueva ubicación
            </Button>
          </WriteOnly>
        }
        list={list}
        placeholder="Buscar por título, descripción o dirección..."
      >
        <FilterSelect label="Publicación" list={list} name="pub" options={PUBLISH_OPTIONS} />
      </ListToolbar>

      <TableFrame>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[96px]">Imagen</TableHead>
              <SortableHead field="title" label="Título" list={list} />
              <SortableHead field="fullAddress" label="Dirección" list={list} />
              <TableHead>Publicado</TableHead>
              <SortableHead field="createdAt" label="Creación" list={list} />
              <TableHead className="w-[120px] text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {locations.length === 0 ? <EmptyRow colSpan={6}>Sin resultados.</EmptyRow> : null}
            {locations.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <ListThumbnail alt={item.title} seed={item.id} src={item.imageUrl} />
                </TableCell>
                <TableCell>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="truncate text-xs tabular-nums text-muted-foreground">
                      {Number(item.latitude).toFixed(6)}, {Number(item.longitude).toFixed(6)}
                    </p>
                  </div>
                </TableCell>
                <TableCell>
                  <p className="max-w-md truncate text-sm text-muted-foreground">{item.fullAddress}</p>
                </TableCell>
                <TableCell>{publishBadge(item.isPublished)}</TableCell>
                <TableCell>
                  <ListDateTimeGT value={item.createdAt} />
                </TableCell>
                <TableCell className="text-right">
                  <DataTableRowActions>
                    <DataTableRowActions.Item href={`${basePath}/${item.id}`} type="link">
                      <Eye className="mr-2 h-4 w-4" />
                      Ver detalle
                    </DataTableRowActions.Item>
                    <WriteOnly>
                      <DataTableRowActions.Item onClick={() => openDialog(item)} type="button">
                        <Edit className="mr-2 h-4 w-4" />
                        Editar
                      </DataTableRowActions.Item>
                      <PublishMenuItems
                        disabled={saving}
                        isPublished={item.isPublished}
                        onDeactivate={() => setConfirmDeactivate(item)}
                        onTogglePublish={() =>
                          item.isPublished
                            ? runAction(() => unpublishLocation(projectId, item.id), { success: "Ubicación despublicada" })
                            : runAction(() => publishLocation(projectId, item.id), { success: "Ubicación publicada" })
                        }
                      />
                    </WriteOnly>
                  </DataTableRowActions>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableFrame>

      <ListFooter entityLabel="ubicaciones" list={list} meta={meta} />

      <LocationFormDialog
        editing={dialog.editing}
        key={dialog.formKey}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
        open={dialog.open}
        projectId={projectId}
      />

      <DeactivateDialog
        description="La ubicación dejará de estar disponible para este proyecto."
        disabled={saving}
        onClose={() => setConfirmDeactivate(null)}
        onConfirm={() => {
          if (confirmDeactivate) {
            runAction(() => deactivateLocation(projectId, confirmDeactivate.id), { success: "Ubicación desactivada" });
          }
        }}
        open={Boolean(confirmDeactivate)}
        title="¿Desactivar esta ubicación?"
      />
    </div>
  );
}
