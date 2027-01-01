import { AxiosError, type AxiosResponse } from "axios";
import { expect, it, vi } from "vitest";

import baseAxios from "../baseAxios";
import { setProjectModule } from "./modules";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../baseAxios", () => ({ default: { put: vi.fn() } }));

it("traduce el motivo con el que la API rechaza el cambio", async () => {
  const response = { status: 400, data: { code: "BAD_REQUEST", message: "Module is not available yet", statusCode: 400 } };
  vi.mocked(baseAxios.put).mockRejectedValue(
    new AxiosError("Request failed", undefined, undefined, undefined, response as AxiosResponse),
  );

  expect(await setProjectModule("p1", "STORE", true)).toMatchObject({
    status: "error",
    errors: [{ title: "Módulo no disponible", statusCode: 400 }],
  });
});
