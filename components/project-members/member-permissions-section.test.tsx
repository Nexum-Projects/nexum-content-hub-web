// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  getMemberPermissions: vi.fn(),
  getMyPermissions: vi.fn(),
  replaceMemberPermissions: vi.fn(),
}));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("@/app/actions/content/permissions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { MemberPermissionsSection } from "./member-permissions-section";

const ok = <T,>(data: T) => ({ status: "success", data });
const fail = (message?: string) => ({ status: "error", errors: [{ title: "Error", message }] });
const renderSection = async (isOwner = false) =>
  render(await MemberPermissionsSection({ isOwner, memberId: "m1", projectId: "p1" }));

beforeEach(() => vi.clearAllMocks());

describe("MemberPermissionsSection", () => {
  it("no consulta permisos para el propietario", async () => {
    await renderSection(true);
    expect(screen.getByText(/tiene acceso total/)).toBeTruthy();
    expect(actions.getMemberPermissions).not.toHaveBeenCalled();
  });

  it("solo ofrece las secciones del plan y guarda el cambio", async () => {
    actions.getMemberPermissions.mockResolvedValue(ok({ MENU_PRODUCTS: "READ" }));
    actions.getMyPermissions.mockResolvedValue(ok({ MENU_PRODUCTS: "WRITE", PRODUCT_CATEGORIES: "WRITE" }));
    actions.replaceMemberPermissions.mockResolvedValue(ok(null));
    await renderSection();

    expect(screen.getAllByRole("combobox")).toHaveLength(2);
    expect(screen.getByText("Revisa las dependencias")).toBeTruthy();

    await userEvent.selectOptions(screen.getByLabelText("Categorías"), "READ");
    expect(screen.queryByText("Revisa las dependencias")).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText("Menú / Productos"), "NONE");
    await userEvent.click(screen.getByRole("button", { name: "Guardar permisos" }));

    expect(actions.replaceMemberPermissions).toHaveBeenCalledWith("p1", "m1", { PRODUCT_CATEGORIES: "READ" });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it.each([
    [fail("Sin permiso"), ok({}), "Sin permiso"],
    [ok({}), fail("Plan no disponible"), "Plan no disponible"],
    [fail(), fail("Plan no disponible"), "Plan no disponible"],
    [fail(), ok({}), "Error del API."],
  ])("muestra el primer mensaje de error disponible", async (member, plan, message) => {
    actions.getMemberPermissions.mockResolvedValue(member);
    actions.getMyPermissions.mockResolvedValue(plan);
    await renderSection();
    expect(screen.getByText(message)).toBeTruthy();
  });
});
