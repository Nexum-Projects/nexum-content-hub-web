// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { createPlan } from "@/app/actions/content/plans";

import { PlanForm } from "./plan-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/app/actions/content/plans", () => ({ createPlan: vi.fn(), updatePlan: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

it("crea un plan con reservas y tienda", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.mocked(createPlan).mockResolvedValue({ status: "success", data: null } as never);
  const container = document.body.appendChild(document.createElement("div"));
  await act(async () => createRoot(container).render(<PlanForm resources={["RESERVATIONS", "STORE"]} />));

  const name = container.querySelector<HTMLInputElement>("#name")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "Pro");
    name.dispatchEvent(new Event("input", { bubbles: true }));
  });
  for (const checkbox of container.querySelectorAll<HTMLInputElement>("[type=checkbox]")) {
    await act(async () => checkbox.click());
  }
  await act(async () => container.querySelector("form")!.requestSubmit());

  expect(container.textContent).toContain("Reservas");
  expect(container.textContent).toContain("Tienda");
  expect(createPlan).toHaveBeenCalledExactlyOnceWith({ name: "Pro", description: undefined, resources: ["RESERVATIONS", "STORE"] });
});
