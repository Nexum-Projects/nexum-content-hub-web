"use client";

import { type FormEvent, useState, useTransition } from "react";
import { Edit, PackagePlus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { unstable_rethrow } from "next/navigation";

import {
  adjustVariantStock,
  createVariant,
  deactivateVariant,
  updateVariant,
  type ProductVariant,
  type StoreProduct,
} from "@/app/actions/content/store";
import { WriteOnly } from "@/components/app/project-permissions";
import { DataTableRowActions } from "@/components/resource-lists/data-table-row-actions";
import { publishBadge } from "@/components/resource-lists/entity-badges";
import { ListEmptyState } from "@/components/resource-lists/list-empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { humanizeMenuProductType } from "@/lib/menu-product-type";

type OpenDialog =
  | { kind: "create"; product: StoreProduct }
  | { kind: "edit" | "stock" | "delete"; product: StoreProduct; variant: ProductVariant };

const TITLES: Record<OpenDialog["kind"], string> = {
  create: "Nueva presentación",
  edit: "Editar presentación",
  stock: "Ajustar existencias",
  delete: "Quitar presentación",
};

const DONE: Record<OpenDialog["kind"], string> = {
  create: "Presentación creada",
  edit: "Presentación actualizada",
  stock: "Existencias actualizadas",
  delete: "Presentación quitada",
};

const SUBMIT: Record<OpenDialog["kind"], string> = {
  create: "Crear",
  edit: "Guardar",
  stock: "Aplicar ajuste",
  delete: "Quitar",
};

function text(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function save(projectId: string, dialog: OpenDialog, form: FormData) {
  if (dialog.kind === "delete") {
    return deactivateVariant(projectId, dialog.variant);
  }
  if (dialog.kind === "stock") {
    return adjustVariantStock(projectId, dialog.variant, Number(form.get("delta")));
  }
  const details = {
    name: text(form, "name"),
    sku: text(form, "sku"),
    priceCents: Math.round(Number(form.get("price")) * 100),
  };
  return dialog.kind === "edit"
    ? updateVariant(projectId, dialog.variant, details)
    : createVariant(projectId, dialog.product.id, { ...details, stock: Number(form.get("stock")) });
}

export function StoreProductsClient({ products, projectId }: Readonly<{ products: StoreProduct[]; projectId: string }>) {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const [saving, startTransition] = useTransition();

  function open(next: OpenDialog) {
    setError(null);
    setDialog(next);
  }

  function restoreFocus(event: Event, closed: OpenDialog) {
    event.preventDefault();
    const row = "variant" in closed && closed.kind !== "delete" ? document.getElementById(`variant-${closed.variant.id}`) : null;
    (row ?? document.getElementById(`product-${closed.product.id}`))?.querySelector("button")?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog) {
      return;
    }
    const form = new FormData(event.currentTarget);
    if (dialog.kind === "stock" && Number(form.get("delta")) === 0) {
      setError({ title: "Ajuste vacío", message: "Escribe un número distinto de 0." });
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const result = await save(projectId, dialog, form);
        if (result.status === "error") {
          setError(result.errors[0] ?? { title: "No se pudo guardar", message: "Intenta nuevamente en unos segundos." });
          return;
        }
        toast.success(DONE[dialog.kind]);
        setDialog(null);
      } catch (error_) {
        unstable_rethrow(error_);
        setError({ title: "No se pudo guardar", message: "Revisa tu conexión e intenta nuevamente." });
      }
    });
  }

  if (products.length === 0 && !dialog) {
    return (
      <ListEmptyState
        actionHref={`/dashboard/projects/${projectId}/products`}
        actionLabel="Ir a productos"
        description="Crea un producto de tipo café empacado, mercancía u otro para venderlo en la tienda."
        icon={ShoppingBag}
        title="Aún no hay productos para vender"
      />
    );
  }

  return (
    <div className="space-y-4">
      {products.map((product) => (
        <Card className="rounded-xl border bg-card p-4 shadow-sm sm:p-6" id={`product-${product.id}`} key={product.id}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">{product.name}</h2>
              <Badge variant="secondary">{humanizeMenuProductType(product.type)}</Badge>
              {publishBadge(product.isPublished)}
            </div>
            <WriteOnly>
              <Button onClick={() => open({ kind: "create", product })} size="sm" type="button" variant="outline">
                <Plus className="h-4 w-4" />
                Agregar presentación
              </Button>
            </WriteOnly>
          </div>

          {product.variants.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Sin presentaciones. Agrega al menos una, por ejemplo «340 g / Molido» o «M / Negro».
            </p>
          ) : (
            <div className="relative mt-4 overflow-x-auto rounded-xl border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Presentación</TableHead>
                    <TableHead className="text-right">Precio</TableHead>
                    <TableHead className="text-right">Existencias</TableHead>
                    <TableHead className="w-16 text-right"><span className="sr-only">Acciones</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {product.variants.map((variant) => (
                    <TableRow id={`variant-${variant.id}`} key={variant.id}>
                      <TableCell>
                        <span className="font-medium">{variant.name}</span>
                        {variant.sku ? <span className="block text-xs text-muted-foreground">SKU {variant.sku}</span> : null}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">Q{(variant.priceCents / 100).toFixed(2)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {variant.stock > 0 ? variant.stock : <Badge variant="destructive">Agotado</Badge>}
                      </TableCell>
                      <TableCell className="text-right">
                        <WriteOnly>
                          <DataTableRowActions>
                            <DataTableRowActions.Item onClick={() => open({ kind: "stock", product, variant })} type="button">
                              <PackagePlus className="mr-2 h-4 w-4" />Ajustar existencias
                            </DataTableRowActions.Item>
                            <DataTableRowActions.Item onClick={() => open({ kind: "edit", product, variant })} type="button">
                              <Edit className="mr-2 h-4 w-4" />Editar
                            </DataTableRowActions.Item>
                            <DataTableRowActions.Item
                              onClick={() => open({ kind: "delete", product, variant })}
                              type="button"
                              variant="destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />Quitar
                            </DataTableRowActions.Item>
                          </DataTableRowActions>
                        </WriteOnly>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      ))}

      <Dialog onOpenChange={(isOpen) => !isOpen && !saving && setDialog(null)} open={dialog !== null}>
        {dialog ? (
          <DialogContent
            onCloseAutoFocus={(event) => restoreFocus(event, dialog)}
            onInteractOutside={(event) => event.preventDefault()}
          >
            <form className="space-y-4" onSubmit={submit}>
              <DialogHeader>
                <DialogTitle>{TITLES[dialog.kind]}</DialogTitle>
                <DialogDescription>
                  {dialog.product.name}
                  {"variant" in dialog ? ` · ${dialog.variant.name}` : null}
                </DialogDescription>
              </DialogHeader>
              <VariantFields dialog={dialog} stock={currentStock(products, dialog)} />
              {error ? (
                <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">
                  <p className="font-medium">{error.title}</p>
                  <p>{error.message}</p>
                </div>
              ) : null}
              <DialogFooter>
                <Button disabled={saving} onClick={() => setDialog(null)} type="button" variant="outline">Cancelar</Button>
                <Button disabled={saving} type="submit" variant={dialog.kind === "delete" ? "destructive" : "default"}>
                  {saving ? "Guardando..." : SUBMIT[dialog.kind]}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}

/** Las existencias pueden cambiar con el diálogo abierto, así que se leen de la lista recién cargada. */
function currentStock(products: StoreProduct[], dialog: OpenDialog) {
  if (!("variant" in dialog)) {
    return 0;
  }
  const latest = products.find(({ id }) => id === dialog.product.id)?.variants.find(({ id }) => id === dialog.variant.id);
  return (latest ?? dialog.variant).stock;
}

function VariantFields({ dialog, stock }: Readonly<{ dialog: OpenDialog; stock: number }>) {
  if (dialog.kind === "delete") {
    return <p className="text-sm">Dejará de estar a la venta y sus existencias ya no se mostrarán. No se puede deshacer desde el panel.</p>;
  }

  if (dialog.kind === "stock") {
    return (
      <div className="space-y-2">
        <p className="text-sm">Existencias actuales: <strong className="tabular-nums">{stock}</strong></p>
        <Label htmlFor="variant-delta">Unidades que entran o salen</Label>
        <Input
          aria-describedby="variant-delta-help"
          autoFocus
          id="variant-delta"
          max={100000}
          min={-stock}
          name="delta"
          required
          step={1}
          type="number"
        />
        <p className="text-xs text-muted-foreground" id="variant-delta-help">Usa un número negativo para retirar unidades, por ejemplo −2.</p>
      </div>
    );
  }

  const variant = dialog.kind === "edit" ? dialog.variant : null;
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="variant-name">Nombre</Label>
        <Input autoFocus defaultValue={variant?.name} id="variant-name" maxLength={120} name="name" pattern=".*\S.*" placeholder="340 g / Molido" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="variant-price">Precio (Q)</Label>
          <Input
            defaultValue={variant ? (variant.priceCents / 100).toFixed(2) : undefined}
            id="variant-price"
            max={1000000}
            min={0.01}
            name="price"
            required
            step={0.01}
            type="number"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="variant-sku">SKU (opcional)</Label>
          <Input defaultValue={variant?.sku ?? undefined} id="variant-sku" maxLength={60} name="sku" />
        </div>
      </div>
      {variant ? null : (
        <div className="space-y-2">
          <Label htmlFor="variant-stock">Existencias iniciales</Label>
          <Input defaultValue={0} id="variant-stock" max={100000} min={0} name="stock" required step={1} type="number" />
        </div>
      )}
    </div>
  );
}
