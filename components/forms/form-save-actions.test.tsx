// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FormSaveActions } from "./form-save-actions";

describe("FormSaveActions", () => {
  it("sin acción de cancelar solo muestra guardar", () => {
    render(<FormSaveActions isSubmitting={false} submitLabel="Guardar" />);
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Guardar"]);
  });

  it("cancela con un enlace y, mientras guarda, lo bloquea", () => {
    const { rerender } = render(<FormSaveActions cancelHref="/volver" isSubmitting={false} submitLabel="Guardar" />);
    expect(screen.getByRole("link", { name: "Cancelar" }).getAttribute("href")).toBe("/volver");

    rerender(<FormSaveActions cancelHref="/volver" isSubmitting submitLabel="Guardar" />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("button", { name: "Cancelar" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Guardando…" }).hasAttribute("disabled")).toBe(true);
  });

  it("cancela con una función", async () => {
    const onCancel = vi.fn();
    render(<FormSaveActions isSubmitting={false} onCancel={onCancel} submitLabel="Guardar" />);
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
