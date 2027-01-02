"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Copy, Eye, Film, ImageIcon } from "lucide-react";
import { toast } from "sonner";

import type { MediaItem } from "@/app/actions/content";
import { deactivateMedia, publishMedia, unpublishMedia } from "@/app/actions/content";
import type { PaginatedPayload } from "@/app/actions/content/paginated-list-types";
import { WriteOnly } from "@/components/app/project-permissions";
import { DataTableRowActions } from "@/components/resource-lists/data-table-row-actions";
import { publishBadge } from "@/components/resource-lists/entity-badges";
import { ListDateTimeGT } from "@/components/resource-lists/list-datetime-gt";
import { ListThumbnail, listPlaceholderGradientClass } from "@/components/resource-lists/list-thumbnail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MEDIA_SORT_FIELDS } from "@/lib/project-list-query";
import { cn } from "@/lib/utils";

import { DeactivateDialog, PublishMenuItems } from "./entity-dialogs";
import {
  EmptyRow,
  FilterSelect,
  ListError,
  ListFooter,
  ListToolbar,
  ListViews,
  PUBLISH_OPTIONS,
  SortableHead,
  TableFrame,
} from "./list-controls";
import { useEntityAction } from "./use-entity-action";
import { useListFilters } from "./use-list-filters";

const TYPE_OPTIONS = [
  ["IMAGE", "Imágenes"],
  ["VIDEO", "Videos"],
] as const;

function copyUrl(url: string) {
  void navigator.clipboard.writeText(url);
  toast.success("URL copiada");
}

function mediaLabel(type: MediaItem["type"]) {
  return type === "IMAGE" ? "Imagen" : "Video";
}

function mediaBadge(type: MediaItem["type"]) {
  return (
    <Badge variant="secondary">
      {type === "IMAGE" ? <ImageIcon className="h-3 w-3" /> : <Film className="h-3 w-3" />}
      {mediaLabel(type)}
    </Badge>
  );
}

export function MediaListClient({
  media,
  meta,
  listError,
  projectId,
}: Readonly<{
  media: MediaItem[];
  meta: PaginatedPayload<MediaItem>["meta"];
  listError?: string | null;
  projectId: string;
}>) {
  const list = useListFilters({
    basePath: `/dashboard/projects/${projectId}/media`,
    filters: { pub: null, mtype: null },
    sortFields: MEDIA_SORT_FIELDS,
  });
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  if (!listError && meta.totalObjects === 0 && list.activeFiltersCount === 0) {
    return (
      <Card className="mx-auto max-w-md rounded-xl border border-dashed border-border bg-muted/15">
        <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <ImageIcon className="h-6 w-6" />
          </span>
          <div className="space-y-1">
            <p className="text-base font-semibold text-foreground">Aún no hay medios</p>
            <p className="text-sm text-muted-foreground">
              Sube imágenes o registra videos para reutilizarlos en el contenido de tu landing.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  const grid = (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {media.length === 0 ? (
        <p className="col-span-full py-8 text-center text-sm text-muted-foreground">Sin resultados.</p>
      ) : null}
      {media.map((item, index) => (
        <MediaCard item={item} key={item.id} onOpen={() => setViewerIndex(index)} projectId={projectId} />
      ))}
    </div>
  );

  const table = (
    <TableFrame>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-[100px]">Vista</TableHead>
            <SortableHead field="type" label="Tipo" list={list} />
            <TableHead>Estado</TableHead>
            <SortableHead field="createdAt" label="Creación" list={list} />
            <TableHead className="w-[120px] text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {media.length === 0 ? <EmptyRow colSpan={5} /> : null}
          {media.map((item, index) => (
            <TableRow className="text-sm" key={item.id}>
              <TableCell>
                <button aria-label="Ver medio" className="text-left" onClick={() => setViewerIndex(index)} type="button">
                  <MediaThumbnail item={item} />
                </button>
              </TableCell>
              <TableCell>{mediaBadge(item.type)}</TableCell>
              <TableCell>{publishBadge(item.isPublic)}</TableCell>
              <TableCell>
                <ListDateTimeGT value={item.createdAt} />
              </TableCell>
              <TableCell className="text-right">
                <MediaActions item={item} onOpen={() => setViewerIndex(index)} projectId={projectId} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableFrame>
  );

  return (
    <div className="space-y-4">
      <ListError message={listError} />
      <ListToolbar list={list} placeholder="Buscar medios…">
        <FilterSelect label="Tipo" list={list} name="mtype" options={TYPE_OPTIONS} />
        <FilterSelect label="Publicación" list={list} name="pub" options={PUBLISH_OPTIONS} />
      </ListToolbar>

      <ListViews
        views={[
          ["grid", grid],
          ["table", table],
        ]}
      />

      <ListFooter entityLabel="medios" list={list} meta={meta} />

      <MediaViewerDialog
        items={media}
        onIndexChange={setViewerIndex}
        open={viewerIndex !== null}
        selectedIndex={viewerIndex ?? 0}
      />
    </div>
  );
}

function MediaThumbnail({ item, className }: Readonly<{ item: MediaItem; className?: string }>) {
  if (item.type === "IMAGE") {
    return <ListThumbnail alt="Medio" className={className} seed={item.id} src={item.value} />;
  }

  return (
    <div className={cn("grid h-12 w-20 shrink-0 place-items-center rounded-lg border bg-muted", className)}>
      <Film className="h-5 w-5 text-muted-foreground" />
    </div>
  );
}

function MediaCard({ item, onOpen, projectId }: Readonly<{ item: MediaItem; onOpen: () => void; projectId: string }>) {
  return (
    <Card className="group overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <button
        className={cn(
          "relative grid aspect-square w-full place-items-center overflow-hidden text-left",
          item.type === "IMAGE" ? "bg-muted" : cn("text-white/90", listPlaceholderGradientClass(item.id)),
        )}
        onClick={onOpen}
        type="button"
      >
        {item.type === "IMAGE" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" src={item.value} />
        ) : (
          <Film className="h-12 w-12 opacity-90 drop-shadow-sm" />
        )}
      </button>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {mediaBadge(item.type)}
          {publishBadge(item.isPublic)}
        </div>
        <div className="flex items-center justify-between border-t border-border pt-3">
          <Button className="h-8 px-2" onClick={onOpen} size="sm" type="button" variant="outline">
            <Eye className="h-3.5 w-3.5" />
            Ver
          </Button>
          <MediaActions item={item} onOpen={onOpen} projectId={projectId} />
        </div>
      </div>
    </Card>
  );
}

function MediaActions({ item, onOpen, projectId }: Readonly<{ item: MediaItem; onOpen: () => void; projectId: string }>) {
  const { pending, runAction } = useEntityAction();
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  return (
    <>
      <DataTableRowActions>
        <DataTableRowActions.Item onClick={onOpen} type="button">
          <Eye className="mr-2 h-4 w-4" />
          Ver
        </DataTableRowActions.Item>
        <DataTableRowActions.Item
          onClick={() => copyUrl(item.value)}
          type="button"
        >
          <Copy className="mr-2 h-4 w-4" />
          Copiar URL
        </DataTableRowActions.Item>
        <WriteOnly>
          <DataTableRowActions.Separator />
          <PublishMenuItems
            disabled={pending}
            isPublished={item.isPublic}
            onDeactivate={() => setConfirmDeactivate(true)}
            onTogglePublish={() =>
              item.isPublic
                ? runAction(() => unpublishMedia(projectId, item.id), { success: "Medio despublicado" })
                : runAction(() => publishMedia(projectId, item.id), { success: "Medio publicado" })
            }
          />
        </WriteOnly>
      </DataTableRowActions>

      <DeactivateDialog
        description="El medio dejará de estar disponible en la biblioteca activa. Si es una imagen del storage de Supabase, también se eliminará el archivo."
        disabled={pending}
        onClose={() => setConfirmDeactivate(false)}
        onConfirm={() => runAction(() => deactivateMedia(projectId, item.id), { success: "Medio desactivado" })}
        open={confirmDeactivate}
        title="¿Desactivar este medio?"
      />
    </>
  );
}

function MediaViewerDialog({
  items,
  onIndexChange,
  open,
  selectedIndex,
}: Readonly<{
  items: MediaItem[];
  onIndexChange: (index: number | null) => void;
  open: boolean;
  selectedIndex: number;
}>) {
  const safeIndex = Math.min(Math.max(selectedIndex, 0), Math.max(items.length - 1, 0));
  const item = items[safeIndex];
  const canMove = items.length > 1;

  const next = () => onIndexChange((safeIndex + 1) % items.length);
  const previous = () => onIndexChange((safeIndex - 1 + items.length) % items.length);

  return (
    <Dialog onOpenChange={(nextOpen) => onIndexChange(nextOpen ? safeIndex : null)} open={open}>
      <DialogContent className="max-w-5xl p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>Vista previa de medio</DialogTitle>
          <DialogDescription>Vista ampliada de los medios del proyecto.</DialogDescription>
        </DialogHeader>
        {item ? (
          <div className="grid gap-0 overflow-hidden rounded-xl bg-card lg:grid-cols-[1fr_280px]">
            <div className="relative grid min-h-[60vh] place-items-center bg-slate-950">
              {item.type === "IMAGE" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt="" className="max-h-[76vh] w-full object-contain" src={item.value} />
              ) : (
                <div className="grid gap-3 text-center text-white">
                  <Film className="mx-auto h-12 w-12" />
                  <p className="text-sm">Vista previa de video</p>
                  <Button asChild variant="secondary">
                    <a href={item.value} rel="noreferrer" target="_blank">Abrir video</a>
                  </Button>
                </div>
              )}
              {canMove ? (
                <>
                  <Button aria-label="Archivo anterior" className="absolute left-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full" onClick={previous} size="icon" type="button" variant="secondary">
                    <ChevronLeft className="h-5 w-5" />
                  </Button>
                  <Button aria-label="Archivo siguiente" className="absolute right-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full" onClick={next} size="icon" type="button" variant="secondary">
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                </>
              ) : null}
            </div>
            <aside className="space-y-4 border-t border-border p-5 lg:border-l lg:border-t-0">
              <div className="flex flex-wrap gap-1.5">
                {mediaBadge(item.type)}
                {publishBadge(item.isPublic)}
              </div>
              <div>
                <p className="text-sm font-medium">URL</p>
                <p className="mt-1 break-all text-xs text-muted-foreground">{item.value}</p>
              </div>
              <Button
                className="w-full"
                onClick={() => copyUrl(item.value)}
                type="button"
                variant="outline"
              >
                <Copy className="h-4 w-4" />
                Copiar URL
              </Button>
              <p className="text-xs text-muted-foreground">
                {safeIndex + 1} de {items.length}
              </p>
            </aside>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
