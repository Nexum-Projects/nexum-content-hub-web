import { AxiosError, type AxiosResponse } from "axios";
import { beforeEach, expect, it, vi } from "vitest";

import baseAxios from "../baseAxios";
import {
  cancelReservation,
  checkReservationPayment,
  confirmReservation,
  fetchReservationsPage,
  getReservation,
  getReservationSettings,
  resendReservationConfirmation,
  saveReservationSettings,
} from "./reservations";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../baseAxios", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

beforeEach(() => vi.resetAllMocks());

it("pide desde hoy, en hora de Guatemala, si no hay filtros", async () => {
  vi.useFakeTimers({ now: new Date("2027-01-02T04:00:00Z") });
  vi.mocked(baseAxios.get).mockResolvedValue({ data: { data: [], meta: { page: 1 } } });

  expect(await fetchReservationsPage("p1", {})).toMatchObject({ status: "success" });

  const [url, config] = vi.mocked(baseAxios.get).mock.calls[0];
  expect(url).toBe("/admin/projects/p1/reservations");
  expect(config?.params).toMatchObject({ from: "2027-01-01" });
  expect(config?.params.to).toBeUndefined();
  vi.useRealTimers();
});

it("cancela sin motivo cuando solo hay espacios", async () => {
  vi.mocked(baseAxios.post).mockResolvedValue({ data: { data: {} } });
  await cancelReservation("p1", "r1", "  ");
  expect(baseAxios.post).toHaveBeenCalledWith("/admin/projects/p1/reservations/r1/cancel", { reason: null });
});

it("explica que el correo no se pudo enviar", async () => {
  const response = { status: 503, data: { code: "EMAIL_UNAVAILABLE", message: "Email could not be sent", statusCode: 503 } };
  vi.mocked(baseAxios.post).mockRejectedValue(
    new AxiosError("Request failed", undefined, undefined, undefined, response as AxiosResponse),
  );
  const result = await resendReservationConfirmation("p1", "r1");
  expect(result).toMatchObject({ status: "error" });
  expect(JSON.stringify(result)).toMatch(/correo/i);
  expect(JSON.stringify(result)).not.toContain("Email could not be sent");
});

it("devuelve el error de la API en cada consulta y cambio", async () => {
  for (const method of [baseAxios.get, baseAxios.post, baseAxios.put]) {
    vi.mocked(method).mockRejectedValue(new AxiosError("Network Error"));
  }
  const results = [
    await fetchReservationsPage("p1", {}),
    await getReservation("p1", "r1"),
    await getReservationSettings("p1"),
    await saveReservationSettings("p1", {} as Parameters<typeof saveReservationSettings>[1]),
    await confirmReservation("p1", "r1"),
    await checkReservationPayment("p1", "r1"),
  ];
  expect(results.map((result) => result.status)).toEqual(Array(6).fill("error"));
});

it("lee y guarda la configuración completa en la misma ruta", async () => {
  const settings = { priceCents: 40000 } as Parameters<typeof saveReservationSettings>[1];
  vi.mocked(baseAxios.get).mockResolvedValue({ data: { data: settings } });
  vi.mocked(baseAxios.put).mockResolvedValue({});
  expect(await getReservationSettings("p1")).toEqual({ status: "success", data: settings });
  expect(await saveReservationSettings("p1", settings)).toEqual({ status: "success", data: null });
  expect(baseAxios.put).toHaveBeenCalledWith("/admin/projects/p1/reservations/settings", settings);
});
