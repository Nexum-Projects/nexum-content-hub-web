"use client";

import { useState } from "react";
import { Edit, LinkIcon, MousePointerClick } from "lucide-react";
import { toast } from "sonner";

import type { ActionButton, PaginatedPayload } from "@/app/actions/content";
import {
  createActionButton,
  deactivateActionButton,
  publishActionButton,
  unpublishActionButton,
  updateActionButton,
} from "@/app/actions/content";
import { WriteOnly } from "@/components/app/project-permissions";
import { DataTableRowActions } from "@/components/resource-lists/data-table-row-actions";
import { publishBadge } from "@/components/resource-lists/entity-badges";
import { ListDateTimeGT } from "@/components/resource-lists/list-datetime-gt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/radix-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ACTION_BUTTON_TYPES, DEFAULT_ACTION_BUTTON_TYPE, humanizeActionButtonType } from "@/lib/action-button-type";
import { ACTION_BUTTON_SORT_FIELDS } from "@/lib/project-list-query";

import { DeactivateDialog, PublishMenuItems, PublishSwitch, SaveDialogFooter } from "./entity-dialogs";
import { EmptyRow, FilterSelect, ListError, ListFooter, ListToolbar, PUBLISH_OPTIONS, SortableHead, TableFrame } from "./list-controls";
import { useEntityAction } from "./use-entity-action";
import { useListFilters } from "./use-list-filters";

const TYPE_OPTIONS = ACTION_BUTTON_TYPES.map((type) => [type, humanizeActionButtonType(type)] as const);

type FormState = {
  type: ActionButton["type"];
  value: string;
  isPublished: boolean;
};

const EMPTY_FORM: FormState = {
  type: DEFAULT_ACTION_BUTTON_TYPE,
  value: "",
  isPublished: false,
};

export function ActionButtonsListClient({
  buttons,
  listError,
  meta,
  projectId,
}: Readonly<{
  buttons: ActionButton[];
  listError?: string | null;
  meta: PaginatedPayload<ActionButton>["meta"];
  projectId: string;
}>) {
  const list = useListFilters({
    basePath: `/dashboard/projects/${projectId}/action-buttons`,
    filters: { pub: null, atype: null },
    sortFields: ACTION_BUTTON_SORT_FIELDS,
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ActionButton | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [confirmDeactivate, setConfirmDeactivate] = useState<ActionButton | null>(null);
  const { pending: saving, runAction } = useEntityAction();
  const updateForm = (changes: Partial<FormState>) => setForm((current) => ({ ...current, ...changes }));

  function openDialog(item: ActionButton | null) {
    setEditing(item);
    setForm(item ? { type: item.type, value: item.value ?? "", isPublished: Boolean(item.isPublished) } : EMPTY_FORM);
    setDialogOpen(true);
  }

  function submitForm() {
    if (!form.value.trim()) {
      toast.error("Ingresa el valor del botón.");
      return;
    }

    const payload = {
      type: form.type,
      value: form.value.trim(),
      isActive: true,
      isPublished: form.isPublished,
      sortOrder: editing?.sortOrder ?? 0,
    };
    runAction(
      () => (editing ? updateActionButton(projectId, editing.id, payload) : createActionButton(projectId, payload)),
      { success: editing ? "Botón actualizado" : "Botón creado", error: "No se pudo guardar" },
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
              <MousePointerClick className="h-4 w-4" />
              Nuevo botón
            </Button>
          </WriteOnly>
        }
        list={list}
        placeholder="Buscar por URL, correo o valor..."
      >
        <FilterSelect label="Tipo" list={list} name="atype" options={TYPE_OPTIONS} />
        <FilterSelect label="Publicación" list={list} name="pub" options={PUBLISH_OPTIONS} />
      </ListToolbar>

      <TableFrame>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <SortableHead field="type" label="Tipo" list={list} />
              <SortableHead field="value" label="Valor" list={list} />
              <TableHead>Publicado</TableHead>
              <SortableHead field="createdAt" label="Creación" list={list} />
              <TableHead className="w-[120px] text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {buttons.length === 0 ? <EmptyRow colSpan={5}>Sin resultados.</EmptyRow> : null}
            {buttons.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <Badge variant="secondary">{humanizeActionButtonType(item.type)}</Badge>
                </TableCell>
                <TableCell>
                  <div className="flex min-w-0 items-center gap-2">
                    <LinkIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="max-w-md truncate text-sm">{item.value}</span>
                  </div>
                </TableCell>
                <TableCell>{publishBadge(item.isPublished)}</TableCell>
                <TableCell>
                  <ListDateTimeGT value={item.createdAt} />
                </TableCell>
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
                        onDeactivate={() => setConfirmDeactivate(item)}
                        onTogglePublish={() =>
                          item.isPublished
                            ? runAction(() => unpublishActionButton(projectId, item.id), { success: "Botón despublicado" })
                            : runAction(() => publishActionButton(projectId, item.id), { success: "Botón publicado" })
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

      <ListFooter entityLabel="botones" list={list} meta={meta} />

      <Dialog onOpenChange={setDialogOpen} open={dialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Editar botón de acción" : "Nuevo botón de acción"}</DialogTitle>
            <DialogDescription>Configura accesos rápidos a redes sociales, WhatsApp o correo.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="action-button-type">Tipo</Label>
              <Select onValueChange={(value) => updateForm({ type: value as ActionButton["type"] })} value={form.type}>
                <SelectTrigger id="action-button-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPE_OPTIONS.map(([type, label]) => (
                    <SelectItem key={type} value={type}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="action-button-value">Valor</Label>
              <Input
                id="action-button-value"
                onChange={(event) => updateForm({ value: event.target.value })}
                placeholder="https://..., correo@dominio.com o URL de destino"
                value={form.value}
              />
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

      <DeactivateDialog
        description="El botón dejará de estar disponible en la biblioteca activa."
        disabled={saving}
        onClose={() => setConfirmDeactivate(null)}
        onConfirm={() => {
          if (confirmDeactivate) {
            runAction(() => deactivateActionButton(projectId, confirmDeactivate.id), { success: "Botón desactivado" });
          }
        }}
        open={Boolean(confirmDeactivate)}
        title="¿Desactivar este botón?"
      />
    </div>
  );
}
