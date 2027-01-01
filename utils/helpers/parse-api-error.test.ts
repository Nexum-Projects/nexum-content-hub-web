import { expect, it } from "vitest";

import { parseApiError } from "./parse-api-error";

it.each([
  ["Module is not included in the project plan", 400, "Módulo fuera del plan"],
  ["Module is not available yet", 400, "Módulo no disponible"],
  ["Module configuration is incomplete: price, slots", 400, "Falta configuración"],
  ["Project not found", 404, "Proyecto no encontrado"],
  ["User cannot manage this project", 403, "Sin permiso"],
  ["User does not have access to this project", 403, "Sin acceso al proyecto"],
])("traduce «%s»", (message, statusCode, title) => {
  const result = parseApiError({ code: "X", message, statusCode });
  expect(result.title).toBe(title);
  expect(result.description).not.toBe(message);
});
