/** Vercel limita el body de server actions (~4.5 MB). Dejamos margen para FormData. */
export const MAX_SERVER_ACTION_IMAGE_BYTES = 4 * 1024 * 1024;

export const MAX_SERVER_ACTION_IMAGE_LABEL = "4MB";

export function formatBytes(size: number) {
  return `${(size / 1024 / 1024).toFixed(2)} MB`;
}

export function validateImageFile(
  file: File,
  options: {
    maxBytes?: number;
    maxBytesLabel?: string;
    accept?: string;
  } = {},
): string | undefined {
  const acceptList = new Set((options.accept ?? "image/jpeg,image/png,image/webp").split(",").map((value) => value.trim()));

  const ext = file.name.split(".").pop()?.toLowerCase();
  if (acceptList.has("image/svg+xml") && ext !== "svg") {
    return "El icono solo puede ser un archivo SVG";
  }

  const allowedByExt = ext === "jpg" || ext === "jpeg" || ext === "png" || ext === "webp" || acceptList.has(`.${ext}`);
  const allowedByType = acceptList.has(file.type);

  if (!allowedByExt && !allowedByType) {
    return "La imagen debe ser JPG, PNG o WEBP.";
  }

  if (options.maxBytes && file.size > options.maxBytes) {
    const limitLabel = options.maxBytesLabel ?? formatBytes(options.maxBytes);
    return `La imagen pesa ${formatBytes(file.size)}. El máximo permitido es ${limitLabel}.`;
  }

  return undefined;
}

export function describeServerActionClientError(error: unknown): string {
  if (!(error instanceof Error)) {
    return "Intenta nuevamente en unos segundos.";
  }

  const message = error.message.trim();

  if (message.includes("An unexpected response was received from the server")) {
    return `La petición no llegó al servidor (límite ~${MAX_SERVER_ACTION_IMAGE_LABEL} con imagen en producción). Usa una imagen más ligera o crea la ubicación sin imagen.`;
  }

  if (message.includes("Failed to fetch") || message.includes("NetworkError")) {
    return "No hubo conexión con el servidor. Revisa tu red e intenta de nuevo.";
  }

  return message || "Intenta nuevamente en unos segundos.";
}
