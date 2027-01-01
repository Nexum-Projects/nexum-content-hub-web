import { isAxiosError } from "axios";

import type { ErrorResponse } from "@/app/actions/types";

import { parseApiError } from "./parse-api-error";

/** Convierte el fallo de una acción en la respuesta de error que muestran las pantallas. */
export function actionError(error: unknown): ErrorResponse {
  const response = isAxiosError(error) ? error.response : undefined;
  const { title, description } = parseApiError(response ? response.data : error);
  return {
    status: "error",
    errors: [{ title, message: description, ...(response ? { statusCode: response.status } : {}) }],
  };
}
