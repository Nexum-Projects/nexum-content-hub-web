// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.hoisted(() => vi.fn());
const content = vi.hoisted(() => ({ getProjectMemberDetail: vi.fn(), getUserDetail: vi.fn() }));
const section = vi.hoisted(() => vi.fn((props: { isOwner: boolean }) => (props.isOwner ? "permisos del propietario" : "permisos")));
vi.mock("@/app/actions/auth", () => ({ getSession }));
vi.mock("@/app/actions/content", () => content);
vi.mock("@/app/actions/content/update-project-member", () => ({ updateProjectMember: vi.fn() }));
vi.mock("@/components/project-members/member-permissions-section", () => ({ MemberPermissionsSection: section }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
}));

import MemberEditPage from "./edit/page";
import MemberPage from "./page";

const params = Promise.resolve({ projectId: "p1", memberId: "m1" });
const member = { id: "m1", userId: "12345678-aaaa", role: "ADMIN", isActive: true };
const user = { id: member.userId, name: "Ana", email: "ana@cafe.test", platformRole: "USER" };

beforeEach(() => {
  vi.clearAllMocks();
  getSession.mockResolvedValue({ platformRole: "SUPER_ADMIN" });
  content.getProjectMemberDetail.mockResolvedValue({ status: "success", data: member });
  content.getUserDetail.mockResolvedValue({ status: "success", data: user });
});

describe("detalle del miembro", () => {
  it("responde 404 si el miembro no existe", async () => {
    content.getProjectMemberDetail.mockResolvedValue({ status: "error", errors: [] });
    await expect(MemberPage({ params })).rejects.toThrow("not found");
    await expect(MemberEditPage({ params })).rejects.toThrow("not found");
  });

  it("muestra la cuenta de plataforma al administrador", async () => {
    render(await MemberPage({ params }));
    expect(screen.getByRole("heading", { level: 1, name: "Ana" })).toBeTruthy();
    expect(screen.getByText("Usuario de la plataforma")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Abrir en administración de usuarios" }).getAttribute("href")).toBe(
      `/dashboard/admin/users/${member.userId}`,
    );
  });

  it("avisa si la cuenta no se pudo cargar", async () => {
    content.getUserDetail.mockResolvedValue({ status: "error", errors: [{ title: "x", message: "API caída" }] });
    render(await MemberPage({ params }));
    expect(screen.getByText("API caída")).toBeTruthy();
    expect(screen.queryByText("Usuario de la plataforma")).toBeNull();
  });

  it("no consulta ni muestra la cuenta a quien no es administrador", async () => {
    getSession.mockResolvedValue({ platformRole: "USER" });
    render(await MemberPage({ params }));
    expect(content.getUserDetail).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1, name: "Usuario 12345678…" })).toBeTruthy();
    expect(screen.queryByText("ana@cafe.test")).toBeNull();
  });
});

describe("edición del miembro", () => {
  it.each([
    ["OWNER", "permisos del propietario"],
    ["ADMIN", "permisos"],
  ])("con rol %s muestra %s", async (role, text) => {
    content.getProjectMemberDetail.mockResolvedValue({ status: "success", data: { ...member, role } });
    render(await MemberEditPage({ params }));
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getByLabelText<HTMLSelectElement>(/Rol en el proyecto/).value).toBe(role);
  });
});
