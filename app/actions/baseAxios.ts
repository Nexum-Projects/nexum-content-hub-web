import { cookies } from "next/headers";
import axios, { isAxiosError } from "axios";
import { redirect } from "next/navigation";

import { env } from "@/utils/env";
import { isJwtExpired } from "@/utils/auth-token";

const baseAxios = axios.create({
  baseURL: env.NEXT_PUBLIC_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * Los ids de la ruta llegan del cliente. Con `../` la API autorizaría un proyecto distinto del que usa el CMS
 * para Storage, así que se rechaza toda ruta que cambie al normalizarla (`..`, `%2e%2e`, `\\`, tabuladores).
 */
function assertLiteralPath(url = "") {
  const path = url.split(/[?#]/)[0];
  if (new URL(path, "http://localhost").pathname !== path) {
    throw new Error("Identificador no valido.");
  }
}

baseAxios.interceptors.request.use(async (config) => {
  assertLiteralPath(config.url);

  const cookieStore = await cookies();
  const session = cookieStore.get("session")?.value;

  if (session && !isJwtExpired(session)) {
    config.headers.Authorization = `Bearer ${session}`;
  }

  return config;
});

baseAxios.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Sesión rechazada por el API (firma inválida, usuario desactivado, secreto rotado): /logout borra las cookies
    // y lleva al login. No se borran aquí porque durante el render de una página Next.js no lo permite.
    // parseApiError deja pasar el redirect por los catch de las acciones (unstable_rethrow).
    if (isAxiosError(error) && error.response?.status === 401) {
      redirect("/logout?reason=session-expired");
    }

    return Promise.reject(error);
  },
);

export default baseAxios;
