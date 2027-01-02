// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner";
import { beforeEach, expect, it, vi } from "vitest";

import { setProjectModule } from "@/app/actions/content/modules";
import type { ProjectModuleStatus } from "@/lib/project-modules";

import { ProjectModulesForm } from "./project-modules-form";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }), unstable_rethrow: vi.fn() }));
vi.mock("@/app/actions/content/modules", () => ({ setProjectModule: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const status = (values: Partial<ProjectModuleStatus>): ProjectModuleStatus => ({
  module: "RESERVATIONS",
  inPlan: true,
  enabled: false,
  active: false,
  ...values,
});

async function render(module: ProjectModuleStatus) {
  const container = document.body.appendChild(document.createElement("div"));
  await act(async () => createRoot(container).render(<ProjectModulesForm modules={[module]} projectId="p1" />));
  return { text: container.textContent, control: container.querySelector<HTMLButtonElement>("[role=switch]")! };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  document.body.innerHTML = "";
});

it.each<[string, Partial<ProjectModuleStatus>, string, boolean]>([
  ["encendido en el plan", { enabled: true, active: true }, "Visible en el sitio", false],
  ["apagado en el plan", {}, "Apagado", false],
  ["fuera del plan", { inPlan: false }, "No incluido en el plan", true],
  ["encendido que salió del plan", { inPlan: false, enabled: true }, "Oculto: fuera del plan", false],
])("%s", async (_, values, text, disabled) => {
  const view = await render(status(values));
  expect(view.text).toContain(text);
  expect(view.control.getAttribute("aria-disabled")).toBe(String(disabled));
  expect(view.control.getAttribute("aria-checked")).toBe(String(values.enabled ?? false));
});

it("guarda una sola vez y conserva el foco mientras espera", async () => {
  let finish!: (value: { status: "success"; data: null }) => void;
  vi.mocked(setProjectModule).mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const { control } = await render(status({}));

  control.focus();
  await act(async () => control.click());
  await act(async () => control.click());
  expect(setProjectModule).toHaveBeenCalledExactlyOnceWith("p1", "RESERVATIONS", true);
  expect(control.disabled).toBe(false);
  expect(control.getAttribute("aria-disabled")).toBe("true");
  expect(document.activeElement).toBe(control);

  await act(async () => finish({ status: "success", data: null }));
  expect(toast.success).toHaveBeenCalledWith("Reservas: encendido");
  expect(refresh).toHaveBeenCalledOnce();
});

it("si el API rechaza el cambio, muestra el motivo y no cambia el interruptor", async () => {
  vi.mocked(setProjectModule).mockResolvedValue({ status: "error", errors: [{ title: "Sin permiso", message: "Motivo" }] });
  const { control } = await render(status({}));

  await act(async () => control.click());
  expect(toast.error).toHaveBeenCalledWith("Sin permiso", { description: "Motivo" });
  expect(control.getAttribute("aria-checked")).toBe("false");
  expect(refresh).not.toHaveBeenCalled();
});

it("fuera del plan y apagado, pulsar no hace nada y el foco se conserva", async () => {
  const { control } = await render(status({ inPlan: false }));

  control.focus();
  await act(async () => control.click());
  expect(setProjectModule).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(control);
});

it("si la llamada falla sin respuesta, avisa y permite reintentar", async () => {
  vi.mocked(setProjectModule).mockRejectedValue(new TypeError("Failed to fetch"));
  const { control } = await render(status({}));

  await act(async () => control.click());
  expect(toast.error).toHaveBeenCalledWith("No se pudo cambiar el módulo", { description: "Revisa tu conexión e intenta de nuevo." });
  expect(control.getAttribute("aria-disabled")).toBe("false");
});
