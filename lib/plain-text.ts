/** Texto de un fragmento HTML en una sola línea, recortado a `max` caracteres. */
export function plainText(html: string | null | undefined, max: number): string {
  return (html ?? "")
    .replace(/<[^<>]*>/g, " ")
    .trim()
    .slice(0, max);
}
