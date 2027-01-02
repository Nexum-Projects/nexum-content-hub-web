"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
  type FieldValues,
  type Path,
  type UseFormReturn,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ImageIcon, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import {
  DEFAULT_MENU_PRODUCT_TYPE,
  humanizeMenuProductType,
  humanizeProductMeasurementUnit,
  MENU_PRODUCT_TYPES,
  PRODUCT_MEASUREMENT_UNITS,
  typeNeedsCategory,
} from "@/lib/menu-product-type";

import {
  updateAwardFromForm,
  updateBannerFromForm,
  updateEventFromForm,
  updateProductFromForm,
  type Award,
  type Banner,
  type EventItem,
  type MenuProduct,
  type ProductCategory,
} from "@/app/actions/content";
import { BannerImageRecommendation } from "@/components/banners/banner-image-recommendation";
import { FieldError, ContentImageUpload, RichTextEditor } from "@/components/content/content-form-controls";
import { FormSaveActions } from "@/components/forms/form-save-actions";
import { EventDateTimePicker } from "@/components/events/event-datetime-picker";
import { EventLocationPicker, type EventLocationValue } from "@/components/events/event-location-picker";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { utcIsoToGuatemalaLocalForm } from "@/lib/datetime-guatemala";
import { humanizeBannerButtonVariant } from "@/utils/helpers/humanize-enum";
import { SafeHtml } from "@/components/content/safe-html";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const optionalImageFile = z
  .custom<File | undefined>(
    (file) => file === undefined || (typeof File !== "undefined" && file instanceof File),
    "Selecciona una imagen válida.",
  )
  .optional()
  .superRefine((file, ctx) => {
    if (!file) {
      return;
    }

    if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
      ctx.addIssue({ code: "custom", message: "Usa una imagen JPG, PNG o WEBP." });
    }

    if (file.size > MAX_IMAGE_SIZE) {
      ctx.addIssue({ code: "custom", message: "La imagen no puede superar 5MB." });
    }
  });

const buttonSchema = z.object({
  label: z.string().trim().min(1, "El texto del botón es requerido.").max(80, "Máximo 80 caracteres."),
  url: z.string().trim().min(1, "La URL es requerida."),
  variant: z.enum(["PRIMARY", "SECONDARY"]),
  target: z.enum(["_self", "_blank"]),
});

const bannerEditSchema = (hasExistingImage: boolean) =>
  z
    .object({
      title: z.string().trim().min(1, "El título es requerido.").max(180, "Máximo 180 caracteres."),
      description: z.string().optional(),
      imageFile: optionalImageFile,
      isPublished: z.boolean(),
      buttons: z.array(buttonSchema),
    })
    .superRefine((value, ctx) => {
      if (!hasExistingImage && !value.imageFile) {
        ctx.addIssue({ code: "custom", path: ["imageFile"], message: "Selecciona una imagen para el banner." });
      }
    });

const productEditSchema = z.object({
  name: z.string().trim().min(1, "El nombre es requerido.").max(160, "Máximo 160 caracteres."),
  description: z.string().optional(),
  imageFile: optionalImageFile,
  type: z.enum(MENU_PRODUCT_TYPES),
  categoryId: z.string().optional(),
  hasMeasurement: z.boolean(),
  measurementValue: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || /^\d+(\.\d{1,2})?$/.test(value), "Usa una cantidad válida, por ejemplo 340."),
  measurementUnit: z.enum(PRODUCT_MEASUREMENT_UNITS).optional(),
  hasPrice: z.boolean(),
  price: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || /^\d+(\.\d{1,2})?$/.test(value), "Usa un precio válido, por ejemplo 35.00."),
  isPublished: z.boolean(),
  isFeatured: z.boolean(),
  removeImage: z.boolean(),
}).superRefine((value, ctx) => {
  if (value.hasPrice && !value.price?.trim()) {
    ctx.addIssue({
      code: "custom",
      message: "Ingresa el precio o desactiva la opción.",
      path: ["price"],
    });
  }
  if (typeNeedsCategory(value.type) && !value.categoryId) {
    ctx.addIssue({
      code: "custom",
      message: "Selecciona la categoría.",
      path: ["categoryId"],
    });
  }
  if (value.hasMeasurement) {
    if (!value.measurementValue?.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Ingresa la cantidad o desactiva la opción.",
        path: ["measurementValue"],
      });
    }
    if (!value.measurementUnit) {
      ctx.addIssue({
        code: "custom",
        message: "Selecciona la unidad de medida.",
        path: ["measurementUnit"],
      });
    }
  }
});

const locationSchema = z
  .object({
    latitude: z.number(),
    longitude: z.number(),
    fullAddress: z.string().trim().min(1, "La dirección es requerida."),
  })
  .nullable()
  .optional();

const eventEditSchema = z
  .object({
    title: z.string().trim().min(1, "El título es requerido.").max(180, "Máximo 180 caracteres."),
    description: z.string().optional(),
    imageFile: optionalImageFile,
    startDate: z.string().trim().min(1, "La fecha de inicio es requerida."),
    endDate: z.string().trim().optional(),
    hasLocation: z.boolean(),
    location: locationSchema,
    hasCapacity: z.boolean(),
    capacity: z
      .string()
      .trim()
      .optional()
      .refine((value) => !value || /^\d+$/.test(value), "La capacidad debe ser un número entero."),
    hasPrice: z.boolean(),
    price: z
      .string()
      .trim()
      .optional()
      .refine((value) => !value || /^\d+(\.\d{1,2})?$/.test(value), "Usa un precio válido, por ejemplo 125.00."),
    status: z.enum(["ACTIVE", "CANCELLED", "FINISHED"]),
    isPublished: z.boolean(),
    isFeatured: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.endDate && value.endDate < value.startDate) {
      ctx.addIssue({
        code: "custom",
        message: "La fecha de fin debe ser posterior al inicio.",
        path: ["endDate"],
      });
    }
    if (value.hasCapacity && !value.capacity?.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Ingresa el cupo máximo o desactiva la opción.",
        path: ["capacity"],
      });
    }
    if (value.hasPrice && !value.price?.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Ingresa el precio o desactiva la opción.",
        path: ["price"],
      });
    }
    if (value.hasLocation && !value.location) {
      ctx.addIssue({
        code: "custom",
        message: "Selecciona una ubicación o desactiva la opción.",
        path: ["location"],
      });
    }
  });

const awardEditSchema = z.object({
  title: z.string().trim().min(1, "El título es requerido.").max(180, "Máximo 180 caracteres."),
  description: z.string().optional(),
  imageFile: optionalImageFile,
  sourceName: z.string().trim().max(180, "Máximo 180 caracteres.").optional(),
  sourceUrl: z.string().trim().optional(),
  awardedAt: z.string().trim().optional(),
  isPublished: z.boolean(),
  isFeatured: z.boolean(),
});

type BannerEditValues = z.infer<ReturnType<typeof bannerEditSchema>>;
type ProductEditValues = z.infer<typeof productEditSchema>;
type EventEditValues = z.infer<typeof eventEditSchema>;
type AwardEditValues = z.infer<typeof awardEditSchema>;

function appendImage(formData: FormData, file: File | undefined, currentImageUrl?: string | null) {
  if (file) {
    formData.append("imageFile", file);
    if (currentImageUrl) {
      formData.append("previousImageUrl", currentImageUrl);
    }
    return;
  }

  if (currentImageUrl) {
    formData.append("imageUrl", currentImageUrl);
  }
}

function appendProductImage(
  formData: FormData,
  file: File | undefined,
  currentImageUrl: string | null | undefined,
  removeImage: boolean,
) {
  if (currentImageUrl) {
    formData.append("previousImageUrl", currentImageUrl);
  }

  if (file) {
    formData.append("imageFile", file);
    return;
  }

  if (removeImage) {
    formData.append("removeImage", "on");
    return;
  }

  if (currentImageUrl) {
    formData.append("imageUrl", currentImageUrl);
  }
}

function appendBoolean(formData: FormData, key: string, value: boolean) {
  if (value) {
    formData.append(key, "on");
  }
}

function appendOptional(formData: FormData, key: string, value?: string | null) {
  if (value?.trim()) {
    formData.append(key, value.trim());
  }
}

function appendEventLocation(formData: FormData, location: EventLocationValue) {
  formData.append("locationLatitude", String(location.latitude));
  formData.append("locationLongitude", String(location.longitude));
  formData.append("locationFullAddress", location.fullAddress);
}

function priceFromCents(priceCents?: number | null) {
  return typeof priceCents === "number" ? (priceCents / 100).toFixed(2) : "";
}

function eventLocationValue(event: EventItem): EventLocationValue | null {
  if (
    typeof event.location?.latitude !== "number" ||
    typeof event.location?.longitude !== "number" ||
    !event.location?.fullAddress
  ) {
    return null;
  }

  return {
    latitude: event.location.latitude,
    longitude: event.location.longitude,
    fullAddress: event.location.fullAddress,
  };
}

function SaveFooter({
  cancelHref,
  isSubmitting,
  label,
}: Readonly<{
  cancelHref: string;
  isSubmitting: boolean;
  label: string;
}>) {
  return (
    <CardFooter className="flex flex-col-reverse gap-3 border-t p-5 sm:flex-row sm:justify-end">
      <FormSaveActions cancelHref={cancelHref} isSubmitting={isSubmitting} stackOnSmallScreens submitLabel={label} />
    </CardFooter>
  );
}

function HeaderActions({ backHref, title }: Readonly<{ backHref: string; title: string }>) {
  return (
    <header className="space-y-4">
      <Button asChild className="rounded-lg" variant="outline">
        <Link href={backHref}>
          <ArrowLeft className="h-4 w-4" />
          Volver al detalle
        </Link>
      </Button>
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">{title}</p>
        <h1 className="text-2xl font-semibold leading-7">Editar contenido</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Actualiza la información del registro. El orden se administra desde su pantalla dedicada.
        </p>
      </div>
    </header>
  );
}

function CurrentImage({ imageUrl, title }: Readonly<{ imageUrl?: string | null; title: string }>) {
  if (!imageUrl) {
    return (
      <div className="grid min-h-44 place-items-center rounded-xl border bg-muted/30 p-6 text-center text-muted-foreground">
        <div>
          <ImageIcon className="mx-auto h-8 w-8" />
          <p className="mt-2 text-sm">No hay imagen guardada.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt={title} className="h-56 w-full object-cover" src={imageUrl} />
      <div className="p-3 text-xs text-muted-foreground">Imagen actual. Al subir una nueva se reemplazará al guardar.</div>
    </div>
  );
}

function PublicationSwitches<T extends FieldValues & { isPublished: boolean; isFeatured?: boolean }>({
  control,
  disabled,
  featured,
}: Readonly<{
  control: Control<T>;
  disabled: boolean;
  featured?: boolean;
}>) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Controller
        control={control}
        name={"isPublished" as Path<T>}
        render={({ field }) => (
          <div className="flex items-center justify-between gap-4 rounded-xl border bg-background p-4">
            <div>
              <p className="font-medium">Publicado</p>
              <p className="text-sm text-muted-foreground">Visible en la landing page.</p>
            </div>
            <Switch aria-label="Publicado" checked={Boolean(field.value)} disabled={disabled} onClick={() => field.onChange(!field.value)} />
          </div>
        )}
      />
      {featured ? (
        <Controller
          control={control}
          name={"isFeatured" as Path<T>}
          render={({ field }) => (
            <div className="flex items-center justify-between gap-4 rounded-xl border bg-background p-4">
              <div>
                <p className="font-medium">Destacado</p>
                <p className="text-sm text-muted-foreground">Aparece con prioridad visual.</p>
              </div>
              <Switch aria-label="Destacado" checked={Boolean(field.value)} disabled={disabled} onClick={() => field.onChange(!field.value)} />
            </div>
          )}
        />
      ) : null}
    </div>
  );
}

function PreviewCard({
  badge,
  buttons,
  description,
  imageUrl,
  published,
  title,
}: Readonly<{
  badge: string;
  buttons?: Array<{ label: string; variant?: "PRIMARY" | "SECONDARY" }>;
  description?: string;
  imageUrl?: string | null;
  published?: boolean;
  title: string;
}>) {

  return (
    <Card className="sticky top-24 h-fit self-start rounded-xl border shadow-sm">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle>Vista previa</CardTitle>
            <CardDescription>Así se verá el contenido publicado.</CardDescription>
          </div>
          <Badge variant={published ? "success" : "warning"}>{published ? "Publicado" : "Borrador"}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative min-h-72 overflow-hidden rounded-xl border bg-muted">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img alt={title} className="absolute inset-0 h-full w-full object-cover" src={imageUrl} />
          ) : (
            <div className="absolute inset-0 grid place-items-center text-muted-foreground">
              <ImageIcon className="h-10 w-10" />
            </div>
          )}
          <div className="absolute inset-0 bg-linear-to-r from-black/75 via-black/35 to-transparent" />
          <div className="relative flex min-h-72 max-w-lg flex-col justify-center p-6 text-white">
            <Badge className="w-fit bg-primary text-primary-foreground">{badge}</Badge>
            <h2 className="mt-4 text-2xl font-semibold">{title || "Título del contenido"}</h2>
            <SafeHtml className="mt-3 text-sm leading-6 text-white/85" fallback="Descripción del contenido aquí." html={description} />
            {buttons?.length ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {buttons.map((button, index) => (
                  <span
                    className={
                      button.variant === "SECONDARY"
                        ? "rounded-lg border border-white/45 px-4 py-2 text-sm font-medium text-white"
                        : "rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white"
                    }
                    key={`${button.label}-${index}`}
                  >
                    {button.label || "Texto del botón"}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function BannerEditForm({ banner, projectId }: Readonly<{ banner: Banner; projectId: string }>) {
  const router = useRouter();
  const [previewUrl, setPreviewUrl] = useStateOrCurrent(banner.imageUrl);
  const form = useForm<BannerEditValues>({
    resolver: zodResolver(bannerEditSchema(Boolean(banner.imageUrl))),
    defaultValues: {
      title: banner.title ?? "",
      description: banner.description ?? "",
      imageFile: undefined,
      isPublished: Boolean(banner.isPublished),
      buttons: (banner.buttons ?? [])
        .slice()
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map((button) => ({
          label: button.label ?? "",
          url: button.url ?? "",
          variant: button.variant ?? "PRIMARY",
          target: button.target ?? "_self",
        })),
    },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "buttons" });
  const values = useWatch({ control: form.control }) as BannerEditValues;
  const detailHref = `/dashboard/projects/${projectId}/banners/${banner.id}`;
  const listHref = `/dashboard/projects/${projectId}/banners`;

  async function onSubmit(data: BannerEditValues) {
    const formData = new FormData();
    formData.append("title", data.title);
    appendOptional(formData, "description", data.description);
    appendImage(formData, data.imageFile, banner.imageUrl);
    appendBoolean(formData, "isActive", banner.isActive ?? true);
    appendBoolean(formData, "isPublished", data.isPublished);
    formData.append("sortOrder", String(banner.sortOrder ?? 0));
    formData.append(
      "buttonsJson",
      JSON.stringify(
        data.buttons.map((button, index) => ({
          ...button,
          isActive: true,
          sortOrder: index,
        })),
      ),
    );

    const result = await updateBannerFromForm(projectId, banner.id, formData);
    if (result.status === "success") {
      toast.success("Banner actualizado");
      router.push(listHref);
      router.refresh();
      return;
    }

    toast.error(result.errors?.[0]?.message ?? "No se pudo guardar el banner.");
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <HeaderActions backHref={detailHref} title="Banners / Editar banner" />
      <form className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_480px]" onSubmit={form.handleSubmit(onSubmit)}>
        <div className="space-y-4">
          <Card className="rounded-xl border shadow-sm">
            <CardHeader>
              <CardTitle>Información principal</CardTitle>
              <CardDescription>Actualiza el mensaje principal que aparecerá en la landing page.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="title">
                  Título
                </label>
                <Input id="title" placeholder="Ej. Nueva temporada de cafés" {...form.register("title")} />
                <FieldError message={form.formState.errors.title?.message} />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">Descripción</p>
                <Controller
                  control={form.control}
                  name="description"
                  render={({ field }) => <RichTextEditor error={form.formState.errors.description?.message} onChange={field.onChange} placeholder="Describe el mensaje del banner..." value={field.value} />}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl border shadow-sm">
            <CardHeader>
              <CardTitle>Imagen del banner</CardTitle>
              <CardDescription>
                JPG, PNG o WEBP. Máximo 5MB. Recomendado 1920 x 800 px o mayor, proporción aproximada 2.4:1.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <CurrentImage imageUrl={banner.imageUrl} title={banner.title} />
              <ContentImageUpload
                emptyLabel="Selecciona una nueva imagen si deseas reemplazar la actual."
                error={form.formState.errors.imageFile?.message}
                file={values.imageFile}
                onChange={(file) => form.setValue("imageFile", file, { shouldDirty: true, shouldValidate: true })}
                onPreviewUrlChange={(url) => setPreviewUrl(url ?? banner.imageUrl ?? null)}
              />
              <BannerImageRecommendation imageUrl={previewUrl} />
            </CardContent>
          </Card>

          <Card className="rounded-xl border shadow-sm">
            <CardHeader>
              <CardTitle>Publicación</CardTitle>
              <CardDescription>El orden del banner se administra desde la pantalla de ordenamiento.</CardDescription>
            </CardHeader>
            <CardContent>
              <PublicationSwitches control={form.control} disabled={form.formState.isSubmitting} />
            </CardContent>
          </Card>

          <Card className="rounded-xl border shadow-sm">
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Botones del banner</CardTitle>
                  <CardDescription>Agrega llamadas a la acción opcionales.</CardDescription>
                </div>
                <Button onClick={() => append({ label: "", url: "", variant: "PRIMARY", target: "_self" })} type="button" variant="outline">
                  <Plus className="h-4 w-4" />
                  Agregar botón
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {fields.length > 2 ? (
                <Alert className="border-warning/30 bg-warning/10">
                  <AlertTitle>Recomendación</AlertTitle>
                  <AlertDescription>Para mantener el banner limpio, usa como máximo 2 botones.</AlertDescription>
                </Alert>
              ) : null}
              {fields.length === 0 ? <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No hay botones configurados.</p> : null}
              {fields.map((field, index) => (
                <Card className="rounded-xl border bg-card shadow-none" key={field.id}>
                  <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 p-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="truncate text-base">{values.buttons?.[index]?.label || "Botón sin título"}</CardTitle>
                        <Badge variant="outline">{humanizeBannerButtonVariant(values.buttons?.[index]?.variant)}</Badge>
                      </div>
                      <CardDescription className="truncate">{values.buttons?.[index]?.url || "Sin URL"}</CardDescription>
                    </div>
                    <Button aria-label="Eliminar botón" onClick={() => remove(index)} size="icon" type="button" variant="ghost">
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </CardHeader>
                  <Separator />
                  <CardContent className="grid gap-4 p-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-sm font-medium" htmlFor={`buttons.${index}.label`}>Texto</label>
                      <Input id={`buttons.${index}.label`} placeholder="Ej. Ver menú" {...form.register(`buttons.${index}.label`)} />
                      <FieldError message={form.formState.errors.buttons?.[index]?.label?.message} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium" htmlFor={`buttons.${index}.url`}>URL destino</label>
                      <Input id={`buttons.${index}.url`} placeholder="Ej. /menu" {...form.register(`buttons.${index}.url`)} />
                      <FieldError message={form.formState.errors.buttons?.[index]?.url?.message} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium" htmlFor={`buttons.${index}.variant`}>Variante</label>
                      <Select id={`buttons.${index}.variant`} {...form.register(`buttons.${index}.variant`)}>
                        <option value="PRIMARY">Principal</option>
                        <option value="SECONDARY">Secundario</option>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium" htmlFor={`buttons.${index}.target`}>Abrir en</label>
                      <Select id={`buttons.${index}.target`} {...form.register(`buttons.${index}.target`)}>
                        <option value="_self">Misma pestaña</option>
                        <option value="_blank">Nueva pestaña</option>
                      </Select>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </CardContent>
            <SaveFooter cancelHref={listHref} isSubmitting={form.formState.isSubmitting} label="Guardar banner" />
          </Card>
        </div>

        <PreviewCard
          badge="Banner"
          buttons={values.buttons}
          description={values.description}
          imageUrl={previewUrl}
          published={values.isPublished}
          title={values.title || "Título del banner"}
        />
      </form>
    </div>
  );
}

export function ProductEditForm({
  product,
  projectId,
  categories,
}: Readonly<{
  product: MenuProduct;
  projectId: string;
  categories: ProductCategory[];
}>) {
  const router = useRouter();
  const [previewUrl, setPreviewUrl] = useStateOrCurrent(product.imageUrl);
  const form = useForm<ProductEditValues>({
    resolver: zodResolver(productEditSchema),
    defaultValues: {
      name: product.name ?? "",
      description: product.description ?? "",
      imageFile: undefined,
      type: product.type ?? DEFAULT_MENU_PRODUCT_TYPE,
      categoryId: product.categoryId ?? product.category?.id ?? "",
      hasMeasurement: typeof product.measurementValue === "number",
      measurementValue: typeof product.measurementValue === "number" ? String(product.measurementValue) : "",
      measurementUnit: product.measurementUnit ?? "GRAMS",
      hasPrice: typeof product.priceCents === "number",
      price: priceFromCents(product.priceCents),
      isPublished: Boolean(product.isPublished),
      isFeatured: Boolean(product.isFeatured),
      removeImage: false,
    },
  });
  const values = useWatch({ control: form.control }) as ProductEditValues;
  const categoryOptions = categories.filter((item) => item.catalogKind === values.type);
  const showCategoryField = typeNeedsCategory(values.type) || categoryOptions.length > 0;
  const detailHref = `/dashboard/projects/${projectId}/products/${product.id}`;
  const listHref = `/dashboard/projects/${projectId}/products`;

  useEffect(() => {
    if (!values.hasPrice) {
      form.setValue("price", "", { shouldDirty: false, shouldValidate: true });
    }
  }, [form, values.hasPrice]);

  useEffect(() => {
    if (!values.hasMeasurement) {
      form.setValue("measurementValue", "", { shouldDirty: false, shouldValidate: true });
    }
  }, [form, values.hasMeasurement]);

  async function onSubmit(data: ProductEditValues) {
    const formData = new FormData();
    formData.append("name", data.name);
    appendOptional(formData, "description", data.description);
    appendProductImage(formData, data.imageFile, product.imageUrl, data.removeImage);
    formData.append("type", data.type);
    if (data.categoryId) {
      formData.append("categoryId", data.categoryId);
    }
    if (data.hasMeasurement) {
      appendOptional(formData, "measurementValue", data.measurementValue);
      if (data.measurementUnit) {
        formData.append("measurementUnit", data.measurementUnit);
      }
    }
    if (data.hasPrice) {
      appendOptional(formData, "price", data.price);
    }
    appendBoolean(formData, "isAvailable", product.isAvailable ?? true);
    appendBoolean(formData, "isActive", product.isActive ?? true);
    appendBoolean(formData, "isPublished", data.isPublished);
    appendBoolean(formData, "isFeatured", data.isFeatured);
    formData.append("sortOrder", String(product.sortOrder ?? 0));

    const result = await updateProductFromForm(projectId, product.id, formData);
    if (result.status === "success") {
      toast.success("Producto actualizado");
      router.push(listHref);
      router.refresh();
      return;
    }

    toast.error(result.errors?.[0]?.message ?? "No se pudo guardar el producto.");
  }

  return (
    <ContentEntityForm
      detailHref={detailHref}
      listHref={listHref}
      badge="Producto"
      allowRemoveImage
      currentImageUrl={product.imageUrl}
      description={values.description}
      form={form}
      imageFile={values.imageFile}
      imageRemoved={values.removeImage}
      imageTitle={product.name}
      onImageFileChange={(file) => {
        if (file) {
          form.setValue("removeImage", false, { shouldDirty: true });
        }
      }}
      onImagePreviewChange={setPreviewUrl}
      onRemoveCurrentImage={() => {
        form.setValue("removeImage", true, { shouldDirty: true, shouldValidate: true });
        form.setValue("imageFile", undefined, { shouldDirty: true, shouldValidate: true });
        setPreviewUrl(null);
      }}
      onSubmit={onSubmit}
      previewImageUrl={previewUrl}
      published={values.isPublished}
      saveLabel="Guardar producto"
      title={values.name || "Nombre del producto"}
      titlePath="name"
      titleText="Menú / Productos / Editar producto"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="type">Tipo</label>
          <Select id="type" {...form.register("type")}>
            {MENU_PRODUCT_TYPES.map((t) => (
              <option key={t} value={t}>
                {humanizeMenuProductType(t)}
              </option>
            ))}
          </Select>
        </div>
        {showCategoryField ? (
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="categoryId">
              Categoría
              {typeNeedsCategory(values.type) ? (
                <>
                  {" "}
                  <span className="text-destructive">*</span>
                </>
              ) : null}
            </label>
            {typeNeedsCategory(values.type) && categoryOptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay categorías de este catálogo.{" "}
                <Link className="font-medium text-primary hover:underline" href={`/dashboard/projects/${projectId}/categories/new`}>
                  Crear una
                </Link>
                .
              </p>
            ) : (
              <Select id="categoryId" {...form.register("categoryId")}>
                <option value="">
                  {typeNeedsCategory(values.type) ? "Selecciona una categoría" : "Sin categoría"}
                </option>
                {categoryOptions.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            )}
            <FieldError message={form.formState.errors.categoryId?.message} />
          </div>
        ) : null}
        <div className="space-y-3 rounded-xl border p-4 md:col-span-2">
          <Controller
            control={form.control}
            name="hasMeasurement"
            render={({ field }) => (
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Definir medida o cantidad</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Úsalo para bolsas de café, unidades o presentaciones con medida.
                  </p>
                </div>
                <Switch aria-label="Definir medida o cantidad" checked={field.value} disabled={form.formState.isSubmitting} onClick={() => field.onChange(!field.value)} type="button" />
              </div>
            )}
          />
          {values.hasMeasurement ? (
            <div className="grid gap-3 pt-1 sm:grid-cols-[1fr_160px]">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="measurementValue">Cantidad</label>
                <Input id="measurementValue" inputMode="decimal" placeholder="Ej. 340" {...form.register("measurementValue")} />
                <FieldError message={form.formState.errors.measurementValue?.message} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="measurementUnit">Unidad</label>
                <Select id="measurementUnit" {...form.register("measurementUnit")}>
                  {PRODUCT_MEASUREMENT_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {humanizeProductMeasurementUnit(unit)}
                    </option>
                  ))}
                </Select>
                <FieldError message={form.formState.errors.measurementUnit?.message} />
              </div>
            </div>
          ) : (
            <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              Se guardará sin medida o presentación definida.
            </p>
          )}
        </div>
        <div className="space-y-3 rounded-xl border p-4 md:col-span-2">
          <Controller
            control={form.control}
            name="hasPrice"
            render={({ field }) => (
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Definir precio</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Desactívalo para guardar el producto sin precio.
                  </p>
                </div>
                <Switch aria-label="Definir precio" checked={field.value} disabled={form.formState.isSubmitting} onClick={() => field.onChange(!field.value)} type="button" />
              </div>
            )}
          />
          {values.hasPrice ? (
            <div className="space-y-2 pt-1">
              <label className="text-sm font-medium" htmlFor="price">Precio</label>
              <Input id="price" inputMode="decimal" placeholder="Ej. 35.00" {...form.register("price")} />
              <FieldError message={form.formState.errors.price?.message} />
            </div>
          ) : (
            <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              Se guardará como sin precio.
            </p>
          )}
        </div>
      </div>
      <PublicationSwitches control={form.control} disabled={form.formState.isSubmitting} featured />
    </ContentEntityForm>
  );
}

export function EventEditForm({ event, projectId }: Readonly<{ event: EventItem; projectId: string }>) {
  const router = useRouter();
  const [previewUrl, setPreviewUrl] = useStateOrCurrent(event.imageUrl);
  const initialLocation = eventLocationValue(event);
  const form = useForm<EventEditValues>({
    resolver: zodResolver(eventEditSchema),
    defaultValues: {
      title: event.title ?? "",
      description: event.description ?? "",
      imageFile: undefined,
      startDate: utcIsoToGuatemalaLocalForm(event.startDate),
      endDate: utcIsoToGuatemalaLocalForm(event.endDate),
      hasLocation: Boolean(event.location),
      location: initialLocation,
      hasCapacity: typeof event.capacity === "number",
      capacity: typeof event.capacity === "number" ? String(event.capacity) : "",
      hasPrice: typeof event.priceCents === "number",
      price: priceFromCents(event.priceCents),
      status: event.status ?? "ACTIVE",
      isPublished: Boolean(event.isPublished),
      isFeatured: Boolean(event.isFeatured),
    },
  });
  const values = useWatch({ control: form.control }) as EventEditValues;
  const detailHref = `/dashboard/projects/${projectId}/events/${event.id}`;
  const listHref = `/dashboard/projects/${projectId}/events`;

  useEffect(() => {
    if (!values.hasCapacity) {
      form.setValue("capacity", "", { shouldDirty: false, shouldValidate: true });
    }
  }, [form, values.hasCapacity]);

  useEffect(() => {
    if (!values.hasPrice) {
      form.setValue("price", "", { shouldDirty: false, shouldValidate: true });
    }
  }, [form, values.hasPrice]);

  useEffect(() => {
    if (!values.hasLocation) {
      form.setValue("location", null, { shouldDirty: false, shouldValidate: true });
    }
  }, [form, values.hasLocation]);

  async function onSubmit(data: EventEditValues) {
    const formData = new FormData();
    formData.append("title", data.title);
    appendOptional(formData, "description", data.description);
    appendImage(formData, data.imageFile, event.imageUrl);
    formData.append("startDate", data.startDate);
    appendOptional(formData, "endDate", data.endDate);
    if (data.hasLocation && data.location) {
      appendEventLocation(formData, data.location);
    } else {
      formData.append("removeLocation", "on");
    }
    if (data.hasCapacity) {
      appendOptional(formData, "capacity", data.capacity);
    }
    if (data.hasPrice) {
      appendOptional(formData, "price", data.price);
    }
    formData.append("status", data.status);
    appendBoolean(formData, "isActive", event.isActive ?? true);
    appendBoolean(formData, "isPublished", data.isPublished);
    appendBoolean(formData, "isFeatured", data.isFeatured);
    formData.append("sortOrder", String(event.sortOrder ?? 0));

    const result = await updateEventFromForm(projectId, event.id, formData);
    if (result.status === "success") {
      toast.success("Evento actualizado");
      router.push(listHref);
      router.refresh();
      return;
    }

    toast.error(result.errors?.[0]?.message ?? "No se pudo guardar el evento.");
  }

  return (
    <ContentEntityForm
      detailHref={detailHref}
      listHref={listHref}
      badge="Evento"
      currentImageUrl={event.imageUrl}
      description={values.description}
      form={form}
      imageFile={values.imageFile}
      imageTitle={event.title}
      onImagePreviewChange={setPreviewUrl}
      onSubmit={onSubmit}
      previewImageUrl={previewUrl}
      published={values.isPublished}
      saveLabel="Guardar evento"
      title={values.title || "Título del evento"}
      titlePath="title"
      titleText="Eventos / Editar evento"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Controller
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <EventDateTimePicker
                hint="Selecciona la fecha y hora de inicio del evento."
                id="startDate"
                label="Fecha inicio"
                onChange={field.onChange}
                value={field.value}
              />
            )}
          />
          <FieldError message={form.formState.errors.startDate?.message} />
        </div>
        <div className="space-y-2">
          <Controller
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <EventDateTimePicker
                hint="Opcional. Borra la selección si el evento no tiene hora de fin."
                id="endDate"
                label="Fecha fin"
                onChange={field.onChange}
                value={field.value}
              />
            )}
          />
          <FieldError message={form.formState.errors.endDate?.message} />
        </div>
        <div className="space-y-3 rounded-xl border p-4 md:col-span-2">
          <Controller
            control={form.control}
            name="hasLocation"
            render={({ field }) => (
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Definir ubicación</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Desactívalo para remover la ubicación del evento.
                  </p>
                </div>
                <Switch aria-label="Definir ubicación" checked={field.value} disabled={form.formState.isSubmitting} onClick={() => field.onChange(!field.value)} type="button" />
              </div>
            )}
          />
          {values.hasLocation ? (
            <Controller
              control={form.control}
              name="location"
              render={({ field }) => (
                <EventLocationPicker
                  disabled={form.formState.isSubmitting}
                  onChange={field.onChange}
                  value={field.value}
                />
              )}
            />
          ) : (
            <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              Al guardar se quitará la ubicación de este evento.
            </p>
          )}
          <FieldError message={form.formState.errors.location?.message} />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="status">Estado</label>
          <Select id="status" {...form.register("status")}>
            <option value="ACTIVE">Activo</option>
            <option value="CANCELLED">Cancelado</option>
            <option value="FINISHED">Finalizado</option>
          </Select>
        </div>
        <div className="space-y-3 rounded-xl border p-4 md:col-span-2">
          <Controller
            control={form.control}
            name="hasCapacity"
            render={({ field }) => (
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Definir cupo máximo</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Desactívalo para guardar el evento sin capacidad definida.
                  </p>
                </div>
                <Switch aria-label="Definir cupo máximo" checked={field.value} disabled={form.formState.isSubmitting} onClick={() => field.onChange(!field.value)} type="button" />
              </div>
            )}
          />
          {values.hasCapacity ? (
            <div className="space-y-2 pt-1">
              <label className="text-sm font-medium" htmlFor="capacity">Capacidad</label>
              <Input id="capacity" inputMode="numeric" placeholder="Ej. 80" {...form.register("capacity")} />
              <FieldError message={form.formState.errors.capacity?.message} />
            </div>
          ) : (
            <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              Se guardará sin capacidad definida.
            </p>
          )}
        </div>
        <div className="space-y-3 rounded-xl border p-4 md:col-span-2">
          <Controller
            control={form.control}
            name="hasPrice"
            render={({ field }) => (
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Definir precio de entrada</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Desactívalo para guardar el evento sin precio.
                  </p>
                </div>
                <Switch aria-label="Definir precio de entrada" checked={field.value} disabled={form.formState.isSubmitting} onClick={() => field.onChange(!field.value)} type="button" />
              </div>
            )}
          />
          {values.hasPrice ? (
            <div className="space-y-2 pt-1">
              <label className="text-sm font-medium" htmlFor="price">Precio</label>
              <Input id="price" inputMode="decimal" placeholder="Ej. 125.00" {...form.register("price")} />
              <FieldError message={form.formState.errors.price?.message} />
            </div>
          ) : (
            <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              Se guardará como sin precio.
            </p>
          )}
        </div>
      </div>
      <PublicationSwitches control={form.control} disabled={form.formState.isSubmitting} featured />
    </ContentEntityForm>
  );
}

export function AwardEditForm({ award, projectId }: Readonly<{ award: Award; projectId: string }>) {
  const router = useRouter();
  const [previewUrl, setPreviewUrl] = useStateOrCurrent(award.imageUrl);
  const form = useForm<AwardEditValues>({
    resolver: zodResolver(awardEditSchema),
    defaultValues: {
      title: award.title ?? "",
      description: award.description ?? "",
      imageFile: undefined,
      sourceName: award.sourceName ?? "",
      sourceUrl: award.sourceUrl ?? "",
      awardedAt: utcIsoToGuatemalaLocalForm(award.awardedAt),
      isPublished: Boolean(award.isPublished),
      isFeatured: Boolean(award.isFeatured),
    },
  });
  const values = useWatch({ control: form.control }) as AwardEditValues;
  const detailHref = `/dashboard/projects/${projectId}/awards/${award.id}`;
  const listHref = `/dashboard/projects/${projectId}/awards`;

  async function onSubmit(data: AwardEditValues) {
    const formData = new FormData();
    formData.append("title", data.title);
    appendOptional(formData, "description", data.description);
    appendImage(formData, data.imageFile, award.imageUrl);
    appendOptional(formData, "sourceName", data.sourceName);
    appendOptional(formData, "sourceUrl", data.sourceUrl);
    appendOptional(formData, "awardedAt", data.awardedAt);
    appendBoolean(formData, "isActive", award.isActive ?? true);
    appendBoolean(formData, "isPublished", data.isPublished);
    appendBoolean(formData, "isFeatured", data.isFeatured);
    formData.append("sortOrder", String(award.sortOrder ?? 0));

    const result = await updateAwardFromForm(projectId, award.id, formData);
    if (result.status === "success") {
      toast.success("Logro actualizado");
      router.push(listHref);
      router.refresh();
      return;
    }

    toast.error(result.errors?.[0]?.message ?? "No se pudo guardar el logro.");
  }

  return (
    <ContentEntityForm
      detailHref={detailHref}
      listHref={listHref}
      badge="Logro"
      currentImageUrl={award.imageUrl}
      description={values.description}
      form={form}
      imageFile={values.imageFile}
      imageTitle={award.title}
      onImagePreviewChange={setPreviewUrl}
      onSubmit={onSubmit}
      previewImageUrl={previewUrl}
      published={values.isPublished}
      saveLabel="Guardar logro"
      title={values.title || "Título del logro"}
      titlePath="title"
      titleText="Logros / Editar logro"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="sourceName">Fuente</label>
          <Input id="sourceName" placeholder="Ej. Revista especializada" {...form.register("sourceName")} />
          <FieldError message={form.formState.errors.sourceName?.message} />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="sourceUrl">URL fuente</label>
          <Input id="sourceUrl" placeholder="https://..." {...form.register("sourceUrl")} />
          <FieldError message={form.formState.errors.sourceUrl?.message} />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Controller
            control={form.control}
            name="awardedAt"
            render={({ field }) => (
              <EventDateTimePicker
                hint="Opcional. Fecha civil del reconocimiento."
                id="awardedAt"
                label="Fecha del reconocimiento"
                onChange={field.onChange}
                value={field.value}
                variant="date"
              />
            )}
          />
          <FieldError message={form.formState.errors.awardedAt?.message} />
        </div>
      </div>
      <PublicationSwitches control={form.control} disabled={form.formState.isSubmitting} featured />
    </ContentEntityForm>
  );
}

type CommonEditValues = FieldValues & {
  description?: string;
  imageFile?: File;
  isPublished: boolean;
  name?: string;
  title?: string;
};

function getFormError<T extends FieldValues>(errors: FieldErrors<T>, key: Path<T>) {
  const record = errors as Record<string, { message?: unknown } | undefined>;
  const message = record[String(key)]?.message;
  return typeof message === "string" ? message : undefined;
}

function ContentEntityForm<T extends CommonEditValues>({
  detailHref,
  listHref,
  badge,
  children,
  currentImageUrl,
  description,
  form,
  imageFile,
  imageTitle,
  onImagePreviewChange,
  onSubmit,
  previewImageUrl,
  published,
  saveLabel,
  title,
  titlePath,
  titleText,
  allowRemoveImage = false,
  imageRemoved = false,
  onRemoveCurrentImage,
  onImageFileChange,
}: Readonly<{
  detailHref: string;
  listHref: string;
  badge: string;
  children: ReactNode;
  currentImageUrl?: string | null;
  description?: string;
  form: UseFormReturn<T>;
  imageFile?: File;
  imageTitle: string;
  onImagePreviewChange: (url: string | null) => void;
  onSubmit: (data: T) => void;
  previewImageUrl?: string | null;
  published?: boolean;
  saveLabel: string;
  title: string;
  titlePath: Path<T>;
  titleText: string;
  allowRemoveImage?: boolean;
  imageRemoved?: boolean;
  onRemoveCurrentImage?: () => void;
  onImageFileChange?: (file: File | undefined) => void;
}>) {
  const visibleCurrentImageUrl = imageRemoved && !imageFile ? null : currentImageUrl;
  const remotePreviewUrl = imageRemoved ? null : (currentImageUrl ?? null);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <HeaderActions backHref={detailHref} title={titleText} />
      <form className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_480px]" onSubmit={form.handleSubmit(onSubmit)}>
        <div className="space-y-4">
          <Card className="rounded-xl border shadow-sm">
            <CardHeader>
              <CardTitle>Información principal</CardTitle>
              <CardDescription>Usa textos claros y breves para que el contenido sea fácil de leer.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor={titlePath}>{titlePath === "name" ? "Nombre" : "Título"}</label>
                <Input id={titlePath} placeholder={titlePath === "name" ? "Ej. Latte de vainilla" : "Ej. Noche de jazz"} {...form.register(titlePath)} />
                <FieldError message={getFormError(form.formState.errors, titlePath)} />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">Descripción</p>
                <Controller
                  control={form.control}
                  name={"description" as Path<T>}
                  render={({ field }) => (
                    <RichTextEditor
                      error={getFormError(form.formState.errors, "description" as Path<T>)}
                      onChange={field.onChange}
                      placeholder="Describe el contenido..."
                      value={typeof field.value === "string" ? field.value : ""}
                    />
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl border shadow-sm">
            <CardHeader>
              <CardTitle>Imagen</CardTitle>
              <CardDescription>
                {allowRemoveImage
                  ? "JPG, PNG o WEBP. Máximo 5MB. Puedes eliminar la imagen actual o reemplazarla con una nueva."
                  : "JPG, PNG o WEBP. Máximo 5MB. Se reemplazará solo si eliges una nueva imagen."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <CurrentImage imageUrl={visibleCurrentImageUrl} title={imageTitle} />
              <ContentImageUpload
                emptyLabel="Selecciona una imagen nueva si deseas cambiar la actual."
                error={getFormError(form.formState.errors, "imageFile" as Path<T>)}
                file={imageFile}
                onChange={(file) => {
                  form.setValue("imageFile" as Path<T>, file as T[Path<T>], { shouldDirty: true, shouldValidate: true });
                  onImageFileChange?.(file);
                }}
                onPreviewUrlChange={onImagePreviewChange}
                remotePreviewUrl={remotePreviewUrl}
              />
              {allowRemoveImage && currentImageUrl && !imageRemoved && !imageFile ? (
                <Button className="w-fit" onClick={onRemoveCurrentImage} type="button" variant="outline">
                  <Trash2 className="h-4 w-4" />
                  Eliminar imagen actual
                </Button>
              ) : null}
            </CardContent>
          </Card>

          <Card className="rounded-xl border shadow-sm">
            <CardHeader>
              <CardTitle>Configuración</CardTitle>
              <CardDescription>Los nuevos elementos se agregan automáticamente al final de la lista. El orden se cambia desde ordenar.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">{children}</CardContent>
            <SaveFooter cancelHref={listHref} isSubmitting={form.formState.isSubmitting} label={saveLabel} />
          </Card>
        </div>

        <PreviewCard badge={badge} description={description} imageUrl={previewImageUrl} published={published} title={title} />
      </form>
    </div>
  );
}

function useStateOrCurrent(current?: string | null): [string | null, (value: string | null) => void] {
  return useState<string | null>(current ?? null);
}
