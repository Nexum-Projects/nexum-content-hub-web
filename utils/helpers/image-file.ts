export type ImageType = { contentType: string; extension: string };

/** Tipo real según los primeros bytes; el nombre y el MIME los declara el cliente y no son fiables. */
function detectRasterType(bytes: Uint8Array): ImageType | null {
  const startsWith = (signature: number[], offset = 0) => signature.every((byte, i) => bytes[offset + i] === byte);

  if (startsWith([0xff, 0xd8, 0xff])) {
    return { contentType: "image/jpeg", extension: "jpg" };
  }
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { contentType: "image/png", extension: "png" };
  }
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
    return { contentType: "image/webp", extension: "webp" };
  }
  return null;
}

export async function assertRasterImage(file: File, maxBytes: number): Promise<ImageType> {
  if (file.size > maxBytes) {
    throw new Error(`La imagen no debe superar ${maxBytes / 1024 / 1024}MB.`);
  }

  const type = detectRasterType(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
  if (!type) {
    throw new Error("La imagen debe ser JPG, PNG o WEBP.");
  }
  return type;
}

/** Solo para el icono de proyecto, que sube un SUPER_ADMIN. */
export async function assertSvgImage(file: File, maxBytes: number): Promise<ImageType> {
  const text = file.size <= maxBytes ? await file.text() : "";
  const isSvg = text.trimStart().startsWith("<") && /<svg[\s>]/i.test(text);
  if (!isSvg) {
    throw new Error(`El icono debe ser un archivo SVG y no superar ${maxBytes / 1024 / 1024}MB.`);
  }
  return { contentType: "image/svg+xml", extension: "svg" };
}
