"use client";

import { useState } from "react";
import { Navigation, Trash2 } from "lucide-react";
import { toast } from "sonner";

import type { ProjectLocation } from "@/app/actions/content";
import { createLocationFromForm, updateLocationFromForm } from "@/app/actions/content";
import { ContentImageUpload, FieldError, RichTextEditor } from "@/components/content/content-form-controls";
import { EventLocationPicker, type EventLocationValue } from "@/components/events/event-location-picker";
import { ListThumbnail } from "@/components/resource-lists/list-thumbnail";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_SERVER_ACTION_IMAGE_BYTES, MAX_SERVER_ACTION_IMAGE_LABEL, validateImageFile } from "@/lib/upload-limits";

import { PublishSwitch, SaveDialogFooter } from "./entity-dialogs";
import { useEntityAction } from "./use-entity-action";

type LocationFormState = {
  title: string;
  description: string;
  imageFile?: File;
  imagePreviewUrl: string | null;
  removeImage: boolean;
  place: EventLocationValue | null;
  isPublished: boolean;
};

type FormErrors = Partial<Record<"title" | "place" | "imageFile", string>>;

const IMAGE_LIMITS = { maxBytes: MAX_SERVER_ACTION_IMAGE_BYTES, maxBytesLabel: MAX_SERVER_ACTION_IMAGE_LABEL };

function initialForm(location: ProjectLocation | null): LocationFormState {
  return {
    title: location?.title ?? "",
    description: location?.description ?? "",
    imagePreviewUrl: null,
    removeImage: false,
    place: location && {
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
      fullAddress: location.fullAddress ?? "",
    },
    isPublished: Boolean(location?.isPublished),
  };
}

function formErrors({ title, place, imageFile }: LocationFormState): FormErrors {
  const errors: FormErrors = {};
  if (!title.trim()) {
    errors.title = "Ingresa un título.";
  }
  if (!place) {
    errors.place = "Selecciona la ubicación en el mapa.";
  }
  const imageError = imageFile && validateImageFile(imageFile, IMAGE_LIMITS);
  if (imageError) {
    errors.imageFile = imageError;
  }
  return errors;
}

function toFormData(form: LocationFormState, previousImageUrl?: string | null) {
  const data = new FormData();
  data.set("title", form.title.trim());
  data.set("description", form.description);
  if (form.place) {
    data.set("latitude", String(form.place.latitude));
    data.set("longitude", String(form.place.longitude));
    data.set("fullAddress", form.place.fullAddress);
  }
  if (form.imageFile) {
    data.set("imageFile", form.imageFile);
  }
  if (form.isPublished) {
    data.set("isPublished", "on");
  }
  if (previousImageUrl) {
    data.set("previousImageUrl", previousImageUrl);
  }
  if (form.removeImage) {
    data.set("removeImage", "on");
  }
  return data;
}

function LocationPreview({
  form,
  imageUrl,
  seed,
}: Readonly<{ form: LocationFormState; imageUrl: string | null; seed: string }>) {
  return (
    <Card className="overflow-hidden rounded-xl border bg-card">
      <ListThumbnail
        alt={form.title || "Vista previa"}
        className="h-36 w-full rounded-none border-0"
        seed={seed}
        src={imageUrl}
      />
      <div className="space-y-2 p-4">
        <p className="text-sm font-semibold">{form.title.trim() || "Título de la ubicación"}</p>
        <p className="line-clamp-3 text-xs text-muted-foreground">
          {form.place?.fullAddress || "Dirección completa seleccionada en el mapa."}
        </p>
        {form.place ? (
          <p className="text-xs tabular-nums text-muted-foreground">
            {form.place.latitude.toFixed(6)}, {form.place.longitude.toFixed(6)}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

/** Crea o edita una ubicación. Cambiar `key` reinicia el formulario. */
export function LocationFormDialog({
  editing,
  open,
  onOpenChange,
  projectId,
}: Readonly<{
  editing: ProjectLocation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
}>) {
  const [form, setForm] = useState(() => initialForm(editing));
  const [errors, setErrors] = useState<FormErrors>({});
  const { pending: saving, runAction } = useEntityAction();
  const updateForm = (changes: Partial<LocationFormState>) => setForm((current) => ({ ...current, ...changes }));

  const remotePreviewUrl = (!form.removeImage && editing?.imageUrl) || null;

  function handleImageValidation(message: string | undefined) {
    setErrors((current) => ({ ...current, imageFile: message }));
    if (message) {
      toast.error("Imagen no válida", { description: message });
    }
  }

  function handleImageChange(file: File | undefined) {
    updateForm({ imageFile: file, removeImage: false });
    if (!file) {
      setErrors((current) => ({ ...current, imageFile: undefined }));
    }
  }

  function submitForm() {
    const nextErrors = formErrors(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const data = toFormData(form, editing?.imageUrl);
    runAction(
      () => (editing ? updateLocationFromForm(projectId, editing.id, data) : createLocationFromForm(projectId, data)),
      { success: editing ? "Ubicación actualizada" : "Ubicación creada", error: "No se pudo guardar la ubicación" },
      () => onOpenChange(false),
    );
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Editar ubicación" : "Nueva ubicación"}</DialogTitle>
          <DialogDescription>
            Configura la dirección del proyecto, una imagen opcional y su visibilidad en la landing page.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-5">
            <div className="grid gap-4 rounded-xl border p-4">
              <div className="space-y-2">
                <Label htmlFor="location-title">Título</Label>
                <Input
                  id="location-title"
                  maxLength={180}
                  onChange={(event) => updateForm({ title: event.target.value })}
                  placeholder="Ej. Sucursal Zona 10"
                  value={form.title}
                />
                <FieldError message={errors.title} />
              </div>

              <div className="space-y-2">
                <Label>Descripción</Label>
                <RichTextEditor
                  onChange={(description) => updateForm({ description })}
                  placeholder="Describe brevemente esta ubicación..."
                  value={form.description}
                />
              </div>
            </div>

            <div className="grid gap-4 rounded-xl border p-4">
              <div>
                <p className="text-sm font-medium">Imagen opcional</p>
                <p className="text-sm text-muted-foreground">
                  Sube una imagen de referencia. En producción el límite es {MAX_SERVER_ACTION_IMAGE_LABEL} para evitar
                  errores al guardar.
                </p>
              </div>
              <ContentImageUpload
                {...IMAGE_LIMITS}
                emptyLabel="Puedes crear la ubicación sin imagen"
                error={errors.imageFile}
                file={form.imageFile}
                formatDescription={`JPG, PNG o WEBP · Máximo ${MAX_SERVER_ACTION_IMAGE_LABEL}`}
                key={form.removeImage ? "removed" : "image"}
                onChange={handleImageChange}
                onPreviewUrlChange={(imagePreviewUrl) => updateForm({ imagePreviewUrl })}
                onValidationError={handleImageValidation}
                remotePreviewUrl={remotePreviewUrl}
              />
              {remotePreviewUrl ? (
                <Button
                  className="w-fit"
                  onClick={() => updateForm({ imageFile: undefined, imagePreviewUrl: null, removeImage: true })}
                  type="button"
                  variant="outline"
                >
                  <Trash2 className="h-4 w-4" />
                  Eliminar imagen actual
                </Button>
              ) : null}
            </div>

            <div className="grid gap-4 rounded-xl border p-4">
              <div>
                <p className="text-sm font-medium">Dirección y coordenadas</p>
                <p className="text-sm text-muted-foreground">
                  Usa el mapa para guardar dirección completa, latitud y longitud.
                </p>
              </div>
              <EventLocationPicker disabled={saving} onChange={(place) => updateForm({ place })} value={form.place} />
              <FieldError message={errors.place} />
            </div>
          </div>

          <div className="space-y-4">
            <PublishSwitch
              checked={form.isPublished}
              description="Visible para la landing page."
              onToggle={() => updateForm({ isPublished: !form.isPublished })}
            />

            <Alert>
              <Navigation className="h-4 w-4" />
              <AlertTitle>Orden automático</AlertTitle>
              <AlertDescription>
                Las nuevas ubicaciones se agregan al final de la lista. Puedes reordenarlas desde la pantalla de
                ordenamiento.
              </AlertDescription>
            </Alert>

            <LocationPreview
              form={form}
              imageUrl={form.imagePreviewUrl ?? remotePreviewUrl}
              seed={editing?.id ?? form.title}
            />
          </div>
        </div>

        <SaveDialogFooter
          onCancel={() => onOpenChange(false)}
          onSubmit={submitForm}
          saving={saving}
          submitLabel={editing ? "Guardar cambios" : "Crear ubicación"}
        />
      </DialogContent>
    </Dialog>
  );
}
