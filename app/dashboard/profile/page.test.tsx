// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ getAuthenticatedUserId: vi.fn(), getSession: vi.fn() }));
const getUserDetail = vi.hoisted(() => vi.fn());
vi.mock("@/app/actions/auth", () => auth);
vi.mock("@/app/actions/content", () => ({ getUserDetail }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));

import ProfilePage from "./page";

beforeEach(() => vi.clearAllMocks());

it("sin sesión lleva al login", async () => {
  auth.getSession.mockResolvedValue(null);
  await expect(ProfilePage()).rejects.toThrow("redirect /login");
});

it("si la API no responde usa la sesión y avisa al administrador", async () => {
  auth.getSession.mockResolvedValue({ name: "Ana", platformRole: "SUPER_ADMIN" });
  auth.getAuthenticatedUserId.mockResolvedValue("u1");
  getUserDetail.mockResolvedValue({ status: "error", errors: [] });
  render(await ProfilePage());

  expect(screen.getByRole("heading", { level: 1, name: "Ana" })).toBeTruthy();
  expect(screen.getByText("No se pudo cargar el detalle desde la API")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Editar perfil" }).getAttribute("href")).toBe("/dashboard/admin/users/u1/edit");
});

it("muestra los datos de la API antes que los de la sesión", async () => {
  auth.getSession.mockResolvedValue({ name: "Ana", platformRole: "USER" });
  auth.getAuthenticatedUserId.mockResolvedValue("u1");
  getUserDetail.mockResolvedValue({
    status: "success",
    data: { id: "u1", name: "Ana María", email: "ana@cafe.test", platformRole: "USER", isActive: false },
  });
  render(await ProfilePage());

  expect(screen.getByRole("heading", { level: 1, name: "Ana María" })).toBeTruthy();
  expect(screen.getByText("Acceso suspendido")).toBeTruthy();
  expect(screen.getAllByText("Inactivo")).toHaveLength(2);
  expect(screen.queryByText("Activo")).toBeNull();
  expect(screen.queryByRole("link", { name: "Editar perfil" })).toBeNull();
});
