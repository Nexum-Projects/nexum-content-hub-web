"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";

import type { Plan, Project } from "@/app/actions/content/types";
import { createProject, updateProject } from "@/app/actions/content";
import { FormSaveActions } from "@/components/forms/form-save-actions";
import { ContentImageUpload, FieldError } from "@/components/content/content-form-controls";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/form-layout";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

const MAX_RASTER_BYTES = 5 * 1024 * 1024;
const MAX_SVG_BYTES = 2 * 1024 * 1024;
const RASTER_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

function projectAvatarDefault(project?: Project | null) {
  if (!project) {
    return "";
  }
  return project.avatarUrl ?? project.avatar_url ?? "";
}

function isNextRedirectError(err: unknown) {
  return (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    typeof (err as { digest?: unknown }).digest === "string" &&
    String((err as { digest: string }).digest).startsWith("NEXT_REDIRECT")
  );
}

export function logoFileError(logo?: File) {
  if (!(logo instanceof File) || logo.size === 0) {
    return null;
  }
  if (logo.size > MAX_RASTER_BYTES) {
    return "El logo no debe superar 5MB";
  }
  const isRaster = RASTER_MIMES.has(logo.type) || (logo.type === "" && /\.(jpe?g|png|webp)$/i.test(logo.name));
  return isRaster ? null : "El logo debe ser JPG, PNG o WEBP";
}

export function iconFileError(icon?: File) {
  if (!(icon instanceof File) || icon.size === 0) {
    return null;
  }
  if (icon.size > MAX_SVG_BYTES) {
    return "El icono no debe superar 2MB";
  }
  const isSvg =
    icon.name.split(".").pop()?.toLowerCase() === "svg" &&
    ["", "image/svg+xml", "application/octet-stream"].includes(icon.type);
  return isSvg ? null : "El icono solo puede ser un archivo SVG";
}

const projectFormSchema = z
  .object({
    name: z.string().min(1, "El nombre es obligatorio"),
    domain: z.string().optional(),
    planId: z.string().min(1, "Selecciona un plan"),
    logoFile: z.custom<File | undefined>().optional(),
    iconFile: z.custom<File | undefined>().optional(),
  })
  .superRefine((data, ctx) => {
    const logoError = logoFileError(data.logoFile);
    if (logoError) {
      ctx.addIssue({ code: "custom", message: logoError, path: ["logoFile"] });
    }
    const iconError = iconFileError(data.iconFile);
    if (iconError) {
      ctx.addIssue({ code: "custom", message: iconError, path: ["iconFile"] });
    }
  });

type ProjectFormValues = z.infer<typeof projectFormSchema>;

function onInvalidSubmit() {
  toast.error("Revisa los campos marcados antes de guardar.");
}

function projectDefaultValues(project?: Project | null): ProjectFormValues {
  return {
    name: project?.name ?? "",
    domain: project?.domain ?? "",
    planId: project?.planId ?? "",
    logoFile: undefined,
    iconFile: undefined,
  };
}

function buildFormData(values: ProjectFormValues, isEdit: boolean, project?: Project | null) {
  const fd = new FormData();
  fd.append("name", values.name);
  fd.append("domain", values.domain?.trim() ?? "");
  fd.append("planId", values.planId);
  if (values.logoFile) {
    fd.append("logoFile", values.logoFile);
  }
  if (values.iconFile) {
    fd.append("iconFile", values.iconFile);
  }
  if (isEdit) {
    fd.append("existingLogoUrl", project?.logoUrl?.trim() ?? "");
    fd.append("existingAvatarUrl", projectAvatarDefault(project).trim());
  }
  return fd;
}

export function ProjectFormPage({
  mode,
  cancelHref,
  backHref,
  backLabel,
  breadcrumbHref,
  breadcrumbParentLabel,
  breadcrumbCurrent,
  title,
  description,
  footerHelper,
  submitLabel,
  project,
  projectId,
  plans,
}: Readonly<{
  mode: "create" | "edit";
  cancelHref: string;
  backHref: string;
  backLabel: string;
  breadcrumbHref: string;
  breadcrumbParentLabel: string;
  breadcrumbCurrent: string;
  title: string;
  description: string;
  footerHelper: string;
  submitLabel: string;
  project?: Project | null;
  projectId?: string;
  /** Planes activos; el plan es obligatorio al crear y define las secciones habilitadas del proyecto. */
  plans: Plan[];
}>) {
  const isEdit = mode === "edit";
  const p = project;
  const existingIconUrl = projectAvatarDefault(p);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: projectDefaultValues(p),
  });

  const {
    control,
    handleSubmit,
    register,
    formState: { errors },
  } = form;

  const onValid = async (values: ProjectFormValues) => {
    const fd = buildFormData(values, isEdit, p);
    setIsSubmitting(true);
    try {
      if (mode === "create") {
        await createProject(fd);
      } else if (projectId) {
        await updateProject(projectId, fd);
        window.location.assign(`/dashboard/projects/${projectId}`);
      } else {
        toast.error("No se pudo identificar el proyecto. Vuelve a abrir la configuración desde el panel.");
      }
    } catch (err) {
      if (isNextRedirectError(err)) {
        throw err;
      }
      const message = err instanceof Error ? err.message : "No se pudo guardar el proyecto.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button asChild className="rounded-lg" variant="outline">
            <Link href={backHref}>
              <ArrowLeft className="h-4 w-4" />
              {backLabel}
            </Link>
          </Button>
          <div className="flex flex-wrap gap-2 sm:justify-end" />
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Link className="font-medium text-primary hover:underline" href={breadcrumbHref}>
              {breadcrumbParentLabel}
            </Link>
            <span className="text-muted-foreground">/</span>
            <span className="text-muted-foreground">{breadcrumbCurrent}</span>
          </div>
          <div>
            <h1 className="text-2xl font-semibold leading-7">{title}</h1>
            {description.trim() ? <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p> : null}
          </div>
        </div>
      </header>

      <form className="space-y-6" onSubmit={handleSubmit(onValid, onInvalidSubmit)}>
        <Card>
          <CardHeader>
            <CardTitle>Datos del proyecto</CardTitle>
            <CardDescription>
              {isEdit ? "Nombre, dominio y plan del proyecto." : "Nombre, dominio opcional, plan y archivos de marca."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <Field label="Nombre">
              <Input {...register("name")} placeholder="Café de Reyes" />
              <FieldError message={errors.name?.message} />
            </Field>
            <Field label="Dominio">
              <Input {...register("domain")} placeholder="ejemplo.com" />
            </Field>
            <Field label="Plan">
              <Select {...register("planId")}>
                <option value="">Selecciona un plan</option>
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.planId?.message} />
              {plans.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No hay planes activos.{" "}
                  <Link className="font-medium text-primary hover:underline" href="/dashboard/admin/plans/new">
                    Crear plan
                  </Link>
                </p>
              ) : null}
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Logo del proyecto</CardTitle>
            <CardDescription>Sube una imagen raster (misma convención que banners y eventos). Opcional.</CardDescription>
          </CardHeader>
          <CardContent>
            <Controller
              control={control}
              name="logoFile"
              render={({ field, fieldState }) => (
                <ContentImageUpload
                  error={fieldState.error?.message}
                  file={field.value}
                  onChange={field.onChange}
                  onPreviewUrlChange={() => {}}
                  remotePreviewUrl={p?.logoUrl?.trim() ? p.logoUrl : null}
                />
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Icono del proyecto</CardTitle>
            <CardDescription>
              Se usa como avatar en tarjetas y en el selector lateral. Solo archivos SVG. Opcional.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Controller
              control={control}
              name="iconFile"
              render={({ field, fieldState }) => (
                <ContentImageUpload
                  accept="image/svg+xml,.svg"
                  error={fieldState.error?.message}
                  file={field.value}
                  formatDescription="Solo SVG · Máx. 2MB"
                  onChange={field.onChange}
                  onPreviewUrlChange={() => {}}
                  previewObjectFit="contain"
                  remotePreviewUrl={existingIconUrl || null}
                />
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardFooter className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">{footerHelper}</p>
            <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
              <FormSaveActions cancelHref={cancelHref} isSubmitting={isSubmitting} submitLabel={submitLabel} />
            </div>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}
