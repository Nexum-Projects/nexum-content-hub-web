import { AxiosError, type AxiosResponse } from "axios";
import { beforeEach, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({}) as Record<string, string | undefined>);
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/utils/env", () => ({ env }));
vi.mock("axios", async (original) => ({ ...(await original<typeof import("axios")>()), default: http }));

import { findLocationByQuery } from "./find-by-query";
import { findReverseGeolocation } from "./find-reverse-geolocation";
import { getGoogleMapsKey } from "./get-google-maps-key";

const geocode = { status: "OK", results: [{ formatted_address: "Zona 1, Guatemala", geometry: { location: { lat: 14, lng: -90 } } }] };
const denied = new AxiosError("x", "ERR", undefined, undefined, { data: { error_message: "Clave no válida" } } as AxiosResponse);

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(env, { GOOGLE_MAPS_KEY: "k", GOOGLE_MAPS_API_URL: "https://geo.test", GOOGLE_MAPS_SEARCH_API_URL: "https://places.test" });
  http.get.mockResolvedValue({ data: geocode });
});

it("usa Places y descarta los lugares sin coordenadas", async () => {
  http.post.mockResolvedValue({
    data: { places: [{ formattedAddress: "A" }, { formattedAddress: "B", location: { latitude: 0, longitude: 1 } }] },
  });
  expect(await findLocationByQuery(" café ")).toEqual({
    status: "success",
    data: { status: "OK", places: [{ formattedAddress: "B", location: { latitude: 0, longitude: 1 }, displayName: { text: "B", languageCode: "es" } }] },
  });
  expect(http.get).not.toHaveBeenCalled();
});

it.each([
  ["falla", () => http.post.mockRejectedValue(new Error("x"))],
  ["no encuentra nada", () => http.post.mockResolvedValue({ data: {} })],
  ["no está configurado", () => void (env.GOOGLE_MAPS_SEARCH_API_URL = undefined)],
])("si Places %s usa Geocoding", async (_case, arrange) => {
  arrange();
  expect(await findLocationByQuery("café")).toMatchObject({
    status: "success",
    data: { places: [{ formattedAddress: "Zona 1, Guatemala", displayName: { text: "Zona 1" } }] },
  });
});

it("resuelve la dirección de un punto", async () => {
  expect(await findReverseGeolocation({ lat: 14, lng: -90 })).toEqual({ status: "success", data: geocode });
  expect(http.get.mock.calls[0][1].params).toMatchObject({ latlng: "14,-90", key: "k" });
});

it("explica los errores de Google y los de configuración", async () => {
  expect(await findLocationByQuery("  ")).toMatchObject({ errors: [{ title: "Búsqueda requerida" }] });
  http.post.mockResolvedValue({ data: {} });
  http.get.mockRejectedValue(denied);
  expect(await findLocationByQuery("café")).toMatchObject({ errors: [{ message: "Clave no válida" }] });
  expect(await findReverseGeolocation({ lat: 1, lng: 1 })).toMatchObject({ errors: [{ message: "Clave no válida" }] });
  http.get.mockRejectedValue(new Error("x"));
  expect(await findLocationByQuery("café")).toMatchObject({ errors: [{ message: "No se pudo buscar la ubicación." }] });
  expect(await findReverseGeolocation({ lat: 1, lng: 1 })).toMatchObject({ errors: [{ message: "No se pudo resolver la ubicación seleccionada." }] });

  env.GOOGLE_MAPS_KEY = undefined;
  expect(await getGoogleMapsKey()).toBe("");
  expect(await findLocationByQuery("café")).toMatchObject({ errors: [{ title: "Google Maps no configurado" }] });
  expect(await findReverseGeolocation({ lat: 1, lng: 1 })).toMatchObject({ errors: [{ title: "Google Maps no configurado" }] });
});
