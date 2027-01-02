"use client";

import { useState } from "react";
import { Clock, Edit } from "lucide-react";
import { toast } from "sonner";

import type { OpeningHour, PaginatedPayload } from "@/app/actions/content";
import {
  createOpeningHour,
  deactivateOpeningHour,
  publishOpeningHour,
  unpublishOpeningHour,
  updateOpeningHour,
} from "@/app/actions/content";
import { WriteOnly } from "@/components/app/project-permissions";
import { DataTableRowActions } from "@/components/resource-lists/data-table-row-actions";
import { publishBadge } from "@/components/resource-lists/entity-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/radix-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OPENING_HOUR_SORT_FIELDS } from "@/lib/project-list-query";
import { humanizeWeekDay } from "@/utils/helpers/humanize-enum";

import { PublishMenuItems, PublishSwitch, SaveDialogFooter } from "./entity-dialogs";
import { EmptyRow, FilterSelect, ListError, ListFooter, ListToolbar, PUBLISH_OPTIONS, SortableHead, TableFrame } from "./list-controls";
import { useEntityAction } from "./use-entity-action";
import { useListFilters } from "./use-list-filters";

const DAYS: OpeningHour["day"][] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const DAY_OPTIONS = DAYS.map((day) => [day, humanizeWeekDay(day)] as const);

type FormState = {
  day: OpeningHour["day"];
  startTime: string;
  endTime: string;
  isPublished: boolean;
};

const EMPTY_FORM: FormState = {
  day: "MONDAY",
  startTime: "08:00",
  endTime: "18:00",
  isPublished: false,
};

function normalizeTime(value: string) {
  return value.length === 5 ? `${value}:00` : value;
}

function displayTime(value?: string) {
  return value?.slice(0, 5) ?? "--:--";
}

export function OpeningHoursListClient({
  hours,
  listError,
  meta,
  projectId,
}: Readonly<{
  hours: OpeningHour[];
  listError?: string | null;
  meta: PaginatedPayload<OpeningHour>["meta"];
  projectId: string;
}>) {
  const list = useListFilters({
    basePath: `/dashboard/projects/${projectId}/opening-hours`,
    defaultOrderBy: "day",
    filters: { pub: null, day: null },
    sortFields: OPENING_HOUR_SORT_FIELDS,
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<OpeningHour | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const { pending: saving, runAction } = useEntityAction();
  const updateForm = (changes: Partial<FormState>) => setForm((current) => ({ ...current, ...changes }));

  function openDialog(item: OpeningHour | null) {
    setEditing(item);
    setForm(
      item
        ? {
            day: item.day,
            startTime: displayTime(item.startTime),
            endTime: displayTime(item.endTime),
            isPublished: Boolean(item.isPublished),
          }
        : EMPTY_FORM,
    );
    setDialogOpen(true);
  }

  function submitForm() {
    if (!form.startTime || !form.endTime) {
      toast.error("Define hora de inicio y fin.");
      return;
    }
    if (form.endTime <= form.startTime) {
      toast.error("La hora de fin debe ser posterior al inicio.");
      return;
    }

    const payload = {
      day: form.day,
      startTime: normalizeTime(form.startTime),
      endTime: normalizeTime(form.endTime),
      isActive: true,
      isPublished: form.isPublished,
    };
    runAction(
      () => (editing ? updateOpeningHour(projectId, editing.id, payload) : createOpeningHour(projectId, payload)),
      { success: editing ? "Horario actualizado" : "Horario creado", error: "No se pudo guardar" },
      () => setDialogOpen(false),
    );
  }

  return (
    <div className="space-y-4">
      <ListError message={listError} />
      <ListToolbar
        actions={
          <WriteOnly>
            <Button onClick={() => openDialog(null)} type="button">
              <Clock className="h-4 w-4" />
              Nuevo horario
            </Button>
          </WriteOnly>
        }
        heading={
          <div>
            <p className="font-medium">Horarios configurados</p>
            <p className="text-sm text-muted-foreground">Administra los horarios visibles en la landing page.</p>
          </div>
        }
        list={list}
      >
        <FilterSelect label="Día" list={list} name="day" options={DAY_OPTIONS} />
        <FilterSelect label="Publicación" list={list} name="pub" options={PUBLISH_OPTIONS} />
      </ListToolbar>

      <TableFrame>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <SortableHead field="day" label="Día" list={list} />
              <SortableHead field="startTime" label="Inicio" list={list} />
              <SortableHead field="endTime" label="Fin" list={list} />
              <TableHead>Publicado</TableHead>
              <TableHead className="w-[120px] text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {hours.length === 0 ? <EmptyRow colSpan={5}>Sin resultados.</EmptyRow> : null}
            {hours.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <Badge variant="secondary">{humanizeWeekDay(item.day)}</Badge>
                </TableCell>
                <TableCell className="tabular-nums">{displayTime(item.startTime)}</TableCell>
                <TableCell className="tabular-nums">{displayTime(item.endTime)}</TableCell>
                <TableCell>{publishBadge(item.isPublished)}</TableCell>
                <TableCell className="text-right">
                  <WriteOnly>
                    <DataTableRowActions>
                      <DataTableRowActions.Item onClick={() => openDialog(item)} type="button">
                        <Edit className="mr-2 h-4 w-4" />
                        Editar
                      </DataTableRowActions.Item>
                      <PublishMenuItems
                        disabled={saving}
                        isPublished={item.isPublished}
                        onDeactivate={() =>
                          runAction(() => deactivateOpeningHour(projectId, item.id), { success: "Horario desactivado" })
                        }
                        onTogglePublish={() =>
                          item.isPublished
                            ? runAction(() => unpublishOpeningHour(projectId, item.id), { success: "Horario despublicado" })
                            : runAction(() => publishOpeningHour(projectId, item.id), { success: "Horario publicado" })
                        }
                      />
                    </DataTableRowActions>
                  </WriteOnly>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableFrame>

      <ListFooter entityLabel="horarios" list={list} meta={meta} />

      <Dialog onOpenChange={setDialogOpen} open={dialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Editar horario" : "Nuevo horario"}</DialogTitle>
            <DialogDescription>Define el día y rango de atención que se mostrará en la landing page.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="hour-day">Día</Label>
              <Select onValueChange={(value) => updateForm({ day: value as OpeningHour["day"] })} value={form.day}>
                <SelectTrigger id="hour-day">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DAY_OPTIONS.map(([day, label]) => (
                    <SelectItem key={day} value={day}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="hour-start">Hora de inicio</Label>
                <Input
                  id="hour-start"
                  onChange={(event) => updateForm({ startTime: event.target.value })}
                  type="time"
                  value={form.startTime}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="hour-end">Hora de fin</Label>
                <Input
                  id="hour-end"
                  onChange={(event) => updateForm({ endTime: event.target.value })}
                  type="time"
                  value={form.endTime}
                />
              </div>
            </div>
            <PublishSwitch
              checked={form.isPublished}
              description="Visible en la landing page."
              onToggle={() => updateForm({ isPublished: !form.isPublished })}
            />
          </div>
          <SaveDialogFooter onCancel={() => setDialogOpen(false)} onSubmit={submitForm} saving={saving} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
