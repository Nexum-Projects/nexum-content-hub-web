// @vitest-environment jsdom
import { configure, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ createUser: vi.fn(), updateUser: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), warning: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("@/app/actions/content", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("sonner", () => ({ toast }));

import type { Project, User } from "@/app/actions/content/types";
import { AdminUserCreateForm, AdminUserEditForm } from "./admin-user-forms";

// Calcular la visibilidad de cada botón triplica lo que tardan estos formularios.
configure({ defaultHidden: true });

const user = userEvent.setup({ delay: null });
const click = (name: string | RegExp) => user.click(screen.getByRole("button", { name }));
const projects = [{ id: "p1", name: "Café", slug: "cafe" }, { id: "p2", name: "Panadería", slug: "pan" }] as Project[];
const ana = { id: "u1", name: "ana", email: "ana@cafe.test", platformRole: "USER" } as User;

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  URL.createObjectURL = () => "blob:nueva";
  URL.revokeObjectURL = () => {};
});

it("crea el usuario con sus proyectos y avisa de los que fallan", async () => {
  actions.createUser.mockResolvedValue({ status: "success", data: { userId: "u9", assignmentErrors: ["Café"] } });
  render(<AdminUserCreateForm projects={projects} showProjectAssignment />);
  await user.type(screen.getByLabelText(/Nombre de usuario/), "luis");
  await user.type(screen.getByLabelText(/Correo/), "luis@cafe.test");
  await user.type(screen.getByLabelText(/Contraseña/), "secreto");
  await user.selectOptions(screen.getByLabelText("Rol de plataforma"), "SUPER_ADMIN");

  await click("Agregar proyecto");
  await click("Quitar proyecto");
  expect(screen.queryByText("Seleccionar proyecto...")).toBeNull();
  await click("Agregar proyecto");
  await click("Crear usuario");
  expect(await screen.findByText("Selecciona un proyecto")).toBeTruthy();
  expect(actions.createUser).not.toHaveBeenCalled();

  await user.click(screen.getByText("Seleccionar proyecto..."));
  await user.type(screen.getByPlaceholderText("Buscar proyecto..."), "xyz");
  expect(screen.getByText("No se encontraron proyectos.")).toBeTruthy();
  await user.clear(screen.getByPlaceholderText("Buscar proyecto..."));
  await user.click(screen.getByText("Panadería"));
  await click("Crear usuario");

  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/admin/users/u9"));
  const data = Object.fromEntries(actions.createUser.mock.calls[0][0]);
  expect(data).toMatchObject({ name: "luis", email: "luis@cafe.test", password: "secreto", platformRole: "SUPER_ADMIN" });
  expect(JSON.parse(data.projectMembershipsJson as string)).toEqual([{ projectId: "p2", role: "MARKETING" }]);
  expect(toast.warning).toHaveBeenCalledWith("Usuario creado. No se pudo asignar a todos los proyectos: Café");
});

it("edita sin cambiar la contraseña y envía los proyectos que ya tenía", async () => {
  actions.updateUser.mockResolvedValueOnce({ status: "error", errors: [] });
  actions.updateUser.mockResolvedValueOnce({ status: "success", data: {} });
  render(
    <AdminUserEditForm
      existingAvatarUrl="https://cdn.test/ana.png"
      initialProjectMemberships={[{ memberId: "m1", projectId: "p1", role: "OWNER" }]}
      projects={projects}
      showProjectAssignment
      user={ana}
    />,
  );
  expect(screen.getByRole("combobox", { name: /^Proyecto: / })).toBeTruthy();
  expect(screen.getByRole("combobox", { name: "Rol" })).toBeTruthy();
  await user.click(screen.getByRole("switch", { name: "Usuario activo" }));
  await user.upload(
    document.querySelector('input[type="file"]') as HTMLInputElement,
    new File(["x"], "ana.png", { type: "image/png" }),
  );
  await click("Guardar cambios");
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("No se pudo actualizar el usuario."));
  await click("Guardar cambios");
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/admin/users"));

  const [id, form] = actions.updateUser.mock.calls[1];
  const data = Object.fromEntries(form);
  expect(id).toBe("u1");
  expect(data).toMatchObject({ existingAvatarUrl: "https://cdn.test/ana.png", avatarFile: expect.any(File) });
  expect(data).not.toHaveProperty("password");
  expect(data).not.toHaveProperty("isActive");
  expect(JSON.parse(data.projectMembershipsJson as string)).toEqual([{ projectId: "p1", role: "OWNER" }]);
  expect(JSON.parse(data.existingProjectMembershipsJson as string)).toEqual([{ memberId: "m1", projectId: "p1" }]);
});

it("no acepta una contraseña corta ni un correo inválido", async () => {
  render(<AdminUserEditForm existingAvatarUrl={null} user={{ ...ana, email: "ana@cafe" }} />);
  const password = screen.getByLabelText("Nueva contraseña");
  password.removeAttribute("minlength");
  await user.type(password, "123");
  await click("Guardar cambios");
  expect(await screen.findByText("Mínimo 6 caracteres si cambias la contraseña")).toBeTruthy();
  expect(screen.getByText("Correo no válido")).toBeTruthy();
  expect(actions.updateUser).not.toHaveBeenCalled();
});
