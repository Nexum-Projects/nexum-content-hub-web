"use client";

import { Power, Trash2 } from "lucide-react";

import { DataTableRowActions } from "@/components/resource-lists/data-table-row-actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";

/** Opciones del menú para publicar, despublicar y desactivar. */
export function PublishMenuItems({
  isPublished,
  disabled,
  onTogglePublish,
  onDeactivate,
}: Readonly<{ isPublished?: boolean; disabled: boolean; onTogglePublish: () => void; onDeactivate: () => void }>) {
  return (
    <>
      <DataTableRowActions.Item disabled={disabled} onClick={onTogglePublish} type="button">
        <Power className="mr-2 h-4 w-4" />
        {isPublished ? "Despublicar" : "Publicar"}
      </DataTableRowActions.Item>
      <DataTableRowActions.Item disabled={disabled} onClick={onDeactivate} type="button" variant="destructive">
        <Trash2 className="mr-2 h-4 w-4" />
        Desactivar
      </DataTableRowActions.Item>
    </>
  );
}

export function DeactivateDialog({
  open,
  title,
  description,
  disabled,
  onClose,
  onConfirm,
}: Readonly<{
  open: boolean;
  title: string;
  description: string;
  disabled: boolean;
  onClose: () => void;
  onConfirm: () => void;
}>) {
  return (
    <AlertDialog onOpenChange={(nextOpen) => !nextOpen && onClose()} open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction className={buttonVariants({ variant: "destructive" })} disabled={disabled} onClick={onConfirm}>
            Desactivar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function PublishSwitch({
  checked,
  description,
  onToggle,
}: Readonly<{ checked: boolean; description: string; onToggle: () => void }>) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border p-4">
      <div>
        <p className="text-sm font-medium">Publicado</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch aria-label="Publicado" checked={checked} onClick={onToggle} />
    </div>
  );
}

export function SaveDialogFooter({
  saving,
  submitLabel = "Guardar",
  onCancel,
  onSubmit,
}: Readonly<{ saving: boolean; submitLabel?: string; onCancel: () => void; onSubmit: () => void }>) {
  return (
    <DialogFooter>
      <Button disabled={saving} onClick={onCancel} type="button" variant="outline">
        Cancelar
      </Button>
      <Button disabled={saving} onClick={onSubmit} type="button">
        {saving ? "Guardando..." : submitLabel}
      </Button>
    </DialogFooter>
  );
}
