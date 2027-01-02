"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Resolver } from "react-hook-form";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ImagePlus,
  Star,
} from "lucide-react";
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

import { createProductFromForm, type ProductCategory } from "@/app/actions/content";
import { FormSaveActions } from "@/components/forms/form-save-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useUnsavedWarning } from "@/lib/use-unsaved-warning";
import { cn } from "@/lib/utils";
import { ContentImageUpload, FieldError, RichTextEditor } from "@/components/content/content-form-controls";
import { SafeHtml } from "@/components/content/safe-html";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function normalizeOptionalFiniteNumber(val: unknown): number | undefined {
  if (val === "" || val === undefined || val === null) {
    return undefined;
  }
  if (typeof val !== "number" || Number.isNaN(val) || !Number.isFinite(val)) {
    return undefined;
  }
  return val;
}

const optionalPriceGtq = z
  .unknown()
  .transform(normalizeOptionalFiniteNumber)
  .pipe(z.number().min(0, "El precio no puede ser negativo").optional());

const optionalMeasurementValue = z
  .unknown()
  .transform(normalizeOptionalFiniteNumber)
  .pipe(z.number().min(0, "La cantidad no puede ser negativa").optional());

const productSchema = z
  .object({
    name: z.string().min(1, "El nombre es requerido").max(160, "Máximo 160 caracteres"),
    description: z.string().optional(),
    imageFile: z
      .instanceof(File)
      .refine((file) => ACCEPTED_TYPES.has(file.type), "Usa JPG, PNG o WEBP")
      .refine((file) => file.size <= MAX_FILE_SIZE, "La imagen no debe superar 5MB")
      .optional(),
    type: z.enum(MENU_PRODUCT_TYPES),
    categoryId: z.string().optional(),
    hasMeasurement: z.boolean(),
    measurementValue: optionalMeasurementValue,
    measurementUnit: z.enum(PRODUCT_MEASUREMENT_UNITS).optional(),
    hasPrice: z.boolean(),
    price: optionalPriceGtq,
    isPublished: z.boolean(),
    isFeatured: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.hasPrice) {
      if (typeof data.price !== "number" || !Number.isFinite(data.price)) {
        ctx.addIssue({
          code: "custom",
          message: "Ingresa el precio o desactiva la opción.",
          path: ["price"],
        });
      }
    }
    if (typeNeedsCategory(data.type) && !data.categoryId) {
      ctx.addIssue({
        code: "custom",
        message: "Selecciona la categoría.",
        path: ["categoryId"],
      });
    }
    if (data.hasMeasurement) {
      if (typeof data.measurementValue !== "number" || !Number.isFinite(data.measurementValue)) {
        ctx.addIssue({
          code: "custom",
          message: "Ingresa la cantidad o desactiva la opción.",
          path: ["measurementValue"],
        });
      }
      if (!data.measurementUnit) {
        ctx.addIssue({
          code: "custom",
          message: "Selecciona la unidad de medida.",
          path: ["measurementUnit"],
        });
      }
    }
  });

type ProductFormValues = {
  name: string;
  description?: string;
  imageFile?: File;
  type: (typeof MENU_PRODUCT_TYPES)[number];
  categoryId?: string;
  hasMeasurement: boolean;
  measurementValue?: number;
  measurementUnit?: (typeof PRODUCT_MEASUREMENT_UNITS)[number];
  hasPrice: boolean;
  price?: number;
  isPublished: boolean;
  isFeatured: boolean;
};

function formatPrice(value?: number) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "Sin precio";
  }

  return `Q${value.toFixed(2)}`;
}

function ProductPreview({
  categoryName,
  imageUrl,
  values,
}: Readonly<{ categoryName: string | null; imageUrl: string | null; values: Partial<ProductFormValues> }>) {
  const previewName = values.name?.trim() || "Nombre del producto";
  const productStatus = values.isPublished ? "Publicado" : "Borrador";
  const productType = humanizeMenuProductType(values.type);
  const measurementLabel =
    values.hasMeasurement && typeof values.measurementValue === "number" && values.measurementUnit
      ? `${values.measurementValue} ${humanizeProductMeasurementUnit(values.measurementUnit)}`
      : null;

  return (
    <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
      <Card>
        <CardHeader>
          <CardTitle>Vista previa</CardTitle>
          <CardDescription>Así se verá el producto dentro del menú.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="relative aspect-[4/3] bg-muted">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt="Producto seleccionado" className="h-full w-full object-cover" src={imageUrl} />
              ) : (
                <div className="grid h-full place-items-center bg-[linear-gradient(135deg,#0f172a,#2563eb)] text-white/75">
                  <div className="text-center">
                    <ImagePlus className="mx-auto h-10 w-10" />
                    <p className="mt-2 text-sm">Imagen del producto</p>
                  </div>
                </div>
              )}
              {values.isFeatured && (
                <Badge className="absolute left-3 top-3 bg-amber-500 text-white">
                  <Star className="h-3 w-3 fill-current" />
                  Destacado
                </Badge>
              )}
            </div>
            <div className="space-y-3 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{productType}</Badge>
                {categoryName ? <Badge variant="outline">{categoryName}</Badge> : null}
                <Badge variant={values.isPublished ? "success" : "warning"}>{productStatus}</Badge>
              </div>
              <div>
                <h2 className="text-xl font-semibold">{previewName}</h2>
                <SafeHtml className="mt-2 text-sm leading-6 text-muted-foreground [&_a]:text-primary [&_a]:underline [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5" fallback="Descripción breve del producto." html={values.description} />
              </div>
              <p
                className={cn(
                  "font-semibold",
                  values.hasPrice && typeof values.price === "number" && Number.isFinite(values.price)
                    ? "text-lg text-primary"
                    : "text-base font-medium text-muted-foreground",
                )}
              >
                {values.hasPrice ? formatPrice(values.price) : "Sin precio"}
              </p>
              {measurementLabel ? <p className="text-xs text-muted-foreground">{measurementLabel}</p> : null}
            </div>
          </div>

        </CardContent>
      </Card>
    </aside>
  );
}

export function ProductForm({ projectId, categories }: Readonly<{ projectId: string; categories: ProductCategory[] }>) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const {
    control,
    formState: { errors, isDirty },
    handleSubmit,
    register,
    reset,
    setValue,
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema) as Resolver<ProductFormValues>,
    defaultValues: {
      name: "",
      description: "",
      type: DEFAULT_MENU_PRODUCT_TYPE,
      categoryId: categories.find((item) => item.catalogKind === DEFAULT_MENU_PRODUCT_TYPE)?.id ?? "",
      hasMeasurement: false,
      measurementValue: undefined,
      measurementUnit: "GRAMS",
      hasPrice: false,
      price: undefined,
      isPublished: false,
      isFeatured: false,
    },
  });

  const values = useWatch({ control });
  const categoryOptions = categories.filter((item) => item.catalogKind === values.type);
  const showCategoryField = typeNeedsCategory(values.type) || categoryOptions.length > 0;
  const productCategory = categoryOptions.find((item) => item.id === values.categoryId)?.name ?? null;

  useEffect(() => {
    if (values.hasPrice === false) {
      setValue("price", undefined, { shouldValidate: true });
    }
  }, [values.hasPrice, setValue]);

  useEffect(() => {
    if (values.hasMeasurement === false) {
      setValue("measurementValue", undefined, { shouldValidate: true });
    }
  }, [values.hasMeasurement, setValue]);

  useEffect(() => {
    const options = categories.filter((item) => item.catalogKind === values.type);
    if (values.categoryId && !options.some((item) => item.id === values.categoryId)) {
      setValue("categoryId", options[0]?.id ?? "", { shouldValidate: true });
    }
  }, [categories, setValue, values.categoryId, values.type]);

  useUnsavedWarning(isDirty && !isSubmitting);

  function onCancel() {
    router.push(`/dashboard/projects/${projectId}/products`);
  }

  async function onSubmit(data: ProductFormValues) {
    setIsSubmitting(true);

    const formData = new FormData();
    formData.append("name", data.name);
    formData.append("description", data.description ?? "");
    if (data.imageFile) {
      formData.append("imageFile", data.imageFile);
    }
    formData.append("type", data.type);
    if (data.categoryId) formData.append("categoryId", data.categoryId);
    if (data.hasMeasurement && typeof data.measurementValue === "number") {
      formData.append("measurementValue", String(data.measurementValue));
    }
    if (data.hasMeasurement && data.measurementUnit) formData.append("measurementUnit", data.measurementUnit);
    if (data.hasPrice && typeof data.price === "number") formData.append("price", String(data.price));
    if (data.isPublished) formData.append("isPublished", "on");
    if (data.isFeatured) formData.append("isFeatured", "on");

    const result = await createProductFromForm(projectId, formData);
    setIsSubmitting(false);

    if (result.status === "error") {
      toast.error(result.errors[0]?.title ?? "No se pudo crear el producto", {
        description: result.errors[0]?.message,
      });
      return;
    }

    toast.success("Producto creado", {
      description: "El producto se guardo correctamente.",
    });
    reset(data);
    router.push(`/dashboard/projects/${projectId}/products`);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="space-y-4">
        <Button asChild className="rounded-lg" variant="outline">
          <Link href={`/dashboard/projects/${projectId}/products`}>
            <ArrowLeft className="h-4 w-4" />
            Volver a productos
          </Link>
        </Button>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <Link className="font-medium text-primary hover:underline" href={`/dashboard/projects/${projectId}/products`}>
              Menú / Productos
            </Link>
            <span className="text-muted-foreground">/</span>
            <span className="text-muted-foreground">Nuevo producto</span>
          </div>
          <div>
            <h1 className="text-2xl font-semibold leading-7">Nuevo producto</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Agrega un producto al menú de la landing page con precio, descripción y estado de publicación. La imagen es opcional.
            </p>
          </div>
        </div>
      </header>

      <form className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.9fr)]" onSubmit={handleSubmit(onSubmit)}>
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Información principal</CardTitle>
              <CardDescription>Define el nombre, tipo y descripción que verá el visitante.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="name">
                  Nombre <span className="text-destructive">*</span>
                </label>
                <Input id="name" placeholder="Ej. Latte de Vainilla" {...register("name")} />
                <FieldError message={errors.name?.message} />
              </div>

              <div className="max-w-xs space-y-2">
                <label className="text-sm font-medium" htmlFor="type">
                  Tipo
                </label>
                <Select id="type" {...register("type")}>
                  {MENU_PRODUCT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {humanizeMenuProductType(t)}
                    </option>
                  ))}
                </Select>
              </div>

              {showCategoryField ? (
                <div className="max-w-xs space-y-2">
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
                    <Select id="categoryId" {...register("categoryId")}>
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
                  <FieldError message={errors.categoryId?.message} />
                </div>
              ) : null}

              <div className="space-y-3 rounded-xl border p-4">
                <Controller
                  control={control}
                  name="hasMeasurement"
                  render={({ field }) => (
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium">Definir medida o cantidad</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Úsalo para bolsas de café, unidades o presentaciones con medida.
                        </p>
                      </div>
                      <Switch aria-label="Definir medida o cantidad" checked={field.value} onClick={() => field.onChange(!field.value)} type="button" />
                    </div>
                  )}
                />
                {values.hasMeasurement ? (
                  <div className="grid gap-3 pt-1 sm:grid-cols-[1fr_160px]">
                    <div className="space-y-2">
                      <label className="text-sm font-medium" htmlFor="measurementValue">
                        Cantidad
                      </label>
                      <Input
                        id="measurementValue"
                        min="0"
                        placeholder="Ej. 340"
                        step="0.01"
                        type="number"
                        {...register("measurementValue", {
                          setValueAs: (value) => {
                            if (value === "") return undefined;
                            const n = Number(value);
                            return Number.isFinite(n) ? n : undefined;
                          },
                        })}
                      />
                      <FieldError message={errors.measurementValue?.message} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium" htmlFor="measurementUnit">
                        Unidad
                      </label>
                      <Select id="measurementUnit" {...register("measurementUnit")}>
                        {PRODUCT_MEASUREMENT_UNITS.map((unit) => (
                          <option key={unit} value={unit}>
                            {humanizeProductMeasurementUnit(unit)}
                          </option>
                        ))}
                      </Select>
                      <FieldError message={errors.measurementUnit?.message} />
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="space-y-3 rounded-xl border p-4">
                <Controller
                  control={control}
                  name="hasPrice"
                  render={({ field }) => (
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium">Definir precio</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Activa esta opción solo si quieres guardar un precio para el producto.
                        </p>
                      </div>
                      <Switch aria-label="Definir precio" checked={field.value} onClick={() => field.onChange(!field.value)} type="button" />
                    </div>
                  )}
                />
                {values.hasPrice ? (
                  <div className="space-y-2 pt-1">
                    <label className="text-sm font-medium" htmlFor="price">
                      Precio
                    </label>
                    <Input
                      id="price"
                      min="0"
                      placeholder="Ej. 28.50"
                      step="0.01"
                      type="number"
                      {...register("price", {
                        setValueAs: (value) => {
                          if (value === "") return undefined;
                          const n = Number(value);
                          return Number.isFinite(n) ? n : undefined;
                        },
                      })}
                    />
                    <FieldError message={errors.price?.message} />
                  </div>
                ) : null}
              </div>

              <Controller
                control={control}
                name="description"
                render={({ field }) => (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Descripción</p>
                    <RichTextEditor placeholder="Describe el producto..." error={errors.description?.message} onChange={field.onChange} value={field.value} />
                    <p className="text-xs text-muted-foreground">El contenido se guarda como HTML para mantener el formato en la landing page.</p>
                  </div>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Imagen del producto</CardTitle>
              <CardDescription>
                Sube una imagen limpia del producto si lo deseas. Recomendado: 1200x900px o superior.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Controller
                control={control}
                name="imageFile"
                render={({ field }) => (
                  <ContentImageUpload
                    error={errors.imageFile?.message}
                    file={field.value}
                    onChange={(file) => field.onChange(file)}
                    onPreviewUrlChange={setPreviewImageUrl}
                  />
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Publicación</CardTitle>
              <CardDescription>Controla la visibilidad del producto.</CardDescription>
            </CardHeader>
            <CardContent className="flex w-full flex-col gap-4">
              <p className="rounded-xl border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                Los nuevos elementos se agregan automáticamente al final de la lista.
              </p>

              <Controller
                control={control}
                name="isPublished"
                render={({ field }) => (
                  <div className="flex w-full items-start justify-between gap-4 rounded-xl border p-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">Publicado</p>
                      <p className="mt-1 text-xs text-muted-foreground">Visible en la landing page.</p>
                    </div>
                    <Switch aria-label="Publicado" checked={field.value} onClick={() => field.onChange(!field.value)} type="button" />
                  </div>
                )}
              />

              <Controller
                control={control}
                name="isFeatured"
                render={({ field }) => (
                  <div className="flex w-full items-start justify-between gap-4 rounded-xl border p-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">Destacado</p>
                      <p className="mt-1 text-xs text-muted-foreground">Resalta el producto en la vista pública.</p>
                    </div>
                    <Switch aria-label="Destacado" checked={field.value} onClick={() => field.onChange(!field.value)} type="button" />
                  </div>
                )}
              />
            </CardContent>
            <CardFooter className="justify-end gap-2 border-t pt-5">
              <FormSaveActions isSubmitting={isSubmitting} onCancel={onCancel} submitLabel="Crear producto" />
            </CardFooter>
          </Card>
        </div>

        <ProductPreview categoryName={productCategory} imageUrl={values.imageFile ? previewImageUrl : null} values={values} />
      </form>
    </div>
  );
}
