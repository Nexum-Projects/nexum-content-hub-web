// @vitest-environment jsdom
import { configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { actions, toast, refresh, nav } = vi.hoisted(() => ({
  actions: { createMediaFromForm: vi.fn(), createProjectMember: vi.fn(), deletePlan: vi.fn(), verifyUserEmail: vi.fn() },
  toast: { error: vi.fn(), success: vi.fn() },
  refresh: vi.fn(),
  nav: { path: "/" },
}));
vi.mock("@/app/actions/content", () => actions);
vi.mock("@/app/actions/content/plans", () => actions);
vi.mock("@/app/actions/content/verify-user-email", () => actions);
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", () => ({
  unstable_rethrow: () => {},
  usePathname: () => nav.path,
  useRouter: () => ({ refresh }),
}));

import { ProjectCard } from "@/app/dashboard/projects/project-card";

import { VerifyUserEmailButton } from "./admin/verify-user-email-button";
import { ProjectPermissionsProvider, WriteOnly } from "./app/project-permissions";
import { PlansListClient } from "./plans/plans-list-client";
import { MediaCreateDialog } from "./project-lists/media-create-dialog";
import { AssignProjectMemberDialog } from "./project-members/assign-project-member-dialog";

configure({ defaultHidden: true });
const user = userEvent.setup({ delay: null, pointerEventsCheck: 0 });
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
/** Espera a que el botón se pueda pulsar: mientras se envía, queda deshabilitado o cambia de texto. */
const click = async (name: string | RegExp) => {
  await waitFor(() => expect(button(name).disabled).toBe(false));
  await user.click(button(name));
};
const choose = async (trigger: HTMLElement, option: string) => {
  trigger.focus();
  await user.keyboard("{Enter}");
  // Dentro de un formulario, Radix añade también un select nativo con las mismas opciones.
  await user.click((await screen.findAllByRole("option", { name: option })).at(-1)!);
};
const success = { status: "success", data: null };
const failure = { status: "error", errors: [{ title: "No se pudo", message: "Detalle" }] };

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {};
  vi.clearAllMocks();
  for (const action of Object.values(actions)) action.mockResolvedValue(success);
});

describe("nuevo medio", () => {
  const photo = (name = "foto.png", type = "image/png") => new File(["x"], name, { type });
  const pick = (file: File) =>
    fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [file] } });
  const sent = () => Object.fromEntries(actions.createMediaFromForm.mock.calls[0][1]);

  beforeEach(async () => {
    URL.createObjectURL = () => "blob:foto";
    URL.revokeObjectURL = () => {};
    render(<MediaCreateDialog projectId="p1" />);
    await click("Nuevo medio");
  });

  it("sube una imagen", async () => {
    await click("Crear medio");
    expect(toast.error).toHaveBeenCalledWith("Imagen requerida", expect.anything());
    const file = photo();
    pick(file);
    await click("Crear medio");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(actions.createMediaFromForm.mock.calls[0][0]).toBe("p1");
    expect(sent()).toEqual({ type: "IMAGE", isPublic: "on", imageFile: file });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("no envía un archivo que no es una imagen", () => {
    pick(photo("nota.pdf", "application/pdf"));
    expect(toast.error).toHaveBeenCalledWith("Imagen no válida", { description: "La imagen debe ser JPG, PNG o WEBP." });
    expect(button("Crear medio").disabled).toBe(true);
  });

  it("registra un video sin publicar", async () => {
    await choose(screen.getAllByRole("combobox")[0], "Video");
    await user.click(screen.getByRole("switch", { name: "Publicado" }));
    fireEvent.submit(document.querySelector("form") as HTMLFormElement);
    expect(toast.error).toHaveBeenCalledWith("URL requerida", expect.anything());
    await user.type(screen.getByLabelText("URL del video"), "https://video.test/1");
    await click("Crear medio");
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(sent()).toEqual({ type: "VIDEO", value: "https://video.test/1" });
  });

  it("explica los fallos de la API y de la red", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    actions.createMediaFromForm.mockResolvedValueOnce(failure).mockRejectedValueOnce(new Error("Failed to fetch"));
    pick(photo());
    await click("Crear medio");
    await waitFor(() => expect(toast.error).toHaveBeenLastCalledWith("No se pudo", { description: "Detalle" }));
    await click("Crear medio");
    await waitFor(() =>
      expect(toast.error).toHaveBeenLastCalledWith("No se pudo crear el medio", {
        description: "No hubo conexión con el servidor. Revisa tu red e intenta de nuevo.",
      }),
    );
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("asignar miembro", () => {
  const people = [
    { id: "u1", name: "Ana", email: "ana@cafe.test" },
    { id: "u2", name: "Luis", email: "luis@cafe.test" },
  ] as never[];
  const open = async (candidates = people, usersLoaded = true) => {
    render(<AssignProjectMemberDialog candidates={candidates} projectId="p1" usersLoaded={usersLoaded} />);
    await click("Asignar miembro");
  };
  const pickLuis = async () => {
    await user.click(screen.getByRole("combobox", { name: "Usuario" }));
    const search = screen.getByPlaceholderText("Buscar por nombre o correo...");
    await user.type(search, "nadie");
    expect(screen.queryByRole("button", { name: /Ana/ })).toBeNull();
    await user.clear(search);
    await user.type(search, "LUIS@");
    expect(screen.queryByRole("button", { name: /Ana/ })).toBeNull();
    await click(/Luis/);
  };

  it("busca a la persona y la asigna con su rol", async () => {
    await open();
    expect(button("Asignar").disabled).toBe(true);
    await pickLuis();
    await choose(screen.getByLabelText("Rol en el proyecto"), "Propietario");
    await click("Asignar");
    expect(actions.createProjectMember).toHaveBeenCalledWith({ projectId: "p1", userId: "u2", role: "OWNER" });
    expect(toast.success).toHaveBeenCalledWith("Miembro asignado", { description: "Luis ya tiene acceso total a este proyecto." });
    expect(refresh).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("si falla conserva la selección", async () => {
    actions.createProjectMember.mockResolvedValue(failure);
    await open();
    await pickLuis();
    await click("Asignar");
    expect(toast.error).toHaveBeenCalledWith("No se pudo", { description: "Detalle" });
    expect(screen.getByRole("combobox", { name: "Usuario" }).textContent).toContain("Luis");
    await click("Cancelar");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    [people, false, /No se pudieron cargar los usuarios/],
    [[], true, /No hay usuarios disponibles/],
  ])("explica por qué no se puede asignar", async (candidates, loaded, message) => {
    await open(candidates, loaded);
    expect(screen.getByText(message)).toBeTruthy();
    expect(button("Asignar").disabled).toBe(true);
  });
});

describe("planes", () => {
  const plans = [
    { id: "a", name: "Completo", description: "Todo", resources: ["BANNERS"] },
    { id: "b", name: "Vacío", resources: [] },
  ] as never[];

  it("elimina un plan tras confirmar", async () => {
    actions.deletePlan.mockResolvedValueOnce(failure);
    render(<PlansListClient plans={plans} />);
    expect(screen.getByText("Banners")).toBeTruthy();
    expect(screen.getByText("Ninguna")).toBeTruthy();
    const remove = async () => {
      const trash = screen.getAllByRole<HTMLButtonElement>("button", { name: "Eliminar plan" })[1];
      await waitFor(() => expect(trash.disabled).toBe(false));
      await user.click(trash);
      expect(screen.getByText("¿Eliminar el plan Vacío?")).toBeTruthy();
      await click("Eliminar");
    };
    await remove();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("No se pudo", { description: "Detalle" }));
    expect(refresh).not.toHaveBeenCalled();
    await remove();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(actions.deletePlan).toHaveBeenCalledWith("b");
  });

  it("cancelar no elimina nada", async () => {
    render(<PlansListClient plans={plans} />);
    await user.click(screen.getAllByRole("button", { name: "Eliminar plan" })[0]);
    await click("Cancelar");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(actions.deletePlan).not.toHaveBeenCalled();
  });

  it("avisa de que no hay planes", () => {
    render(<PlansListClient plans={[]} />);
    expect(screen.getByText(/Sin planes/)).toBeTruthy();
  });
});

it("verificar correo pide confirmación", async () => {
  actions.verifyUserEmail.mockResolvedValueOnce(failure);
  render(<VerifyUserEmailButton userEmail="ana@cafe.test" userId="u1" />);
  await click("Verificar correo");
  expect(screen.getByText("ana@cafe.test")).toBeTruthy();
  await click("Confirmar verificación");
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Detalle"));
  await click("Confirmar verificación");
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  expect(actions.verifyUserEmail).toHaveBeenCalledWith("u1");
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

describe("permisos en la interfaz", () => {
  const show = (path: string, permissions: object | null) => {
    nav.path = `/dashboard/projects/p1${path}`;
    return render(
      <ProjectPermissionsProvider permissions={permissions} projectId="p1">
        Contenido <WriteOnly>Crear</WriteOnly>
      </ProjectPermissionsProvider>,
    ).container.textContent;
  };

  it.each([
    ["/banners", { BANNERS: "WRITE" }, "Contenido Crear"],
    ["/banners", { BANNERS: "READ" }, "Contenido "],
    ["/banners", null, "Contenido Crear"],
    ["/settings", {}, "Contenido Crear"],
  ])("%s con %o", (path, permissions, expected) => {
    expect(show(path, permissions)).toBe(expected);
  });

  it.each([
    ["/banners", {}, "Sin acceso a Banners"],
    ["/banners/new", { BANNERS: "READ" }, "Solo lectura en Banners"],
  ])("bloquea %s con %o", (path, permissions, message) => {
    const shown = show(path, permissions);
    expect(shown).toContain(message);
    expect(shown).not.toContain("Contenido");
    expect(screen.getByRole("link").getAttribute("href")).toBe("/dashboard/projects/p1");
  });
});

it("la tarjeta de proyecto usa sus imágenes o las iniciales", () => {
  const images = (project: object) => {
    const { container, unmount } = render(<ProjectCard index={0} project={project as never} />);
    const found = { text: container.textContent, sources: [...container.querySelectorAll("img")].map((img) => img.getAttribute("src")) };
    unmount();
    return found;
  };
  expect(images({ id: "p", name: "Café De Reyes" })).toMatchObject({ text: expect.stringContaining("CD"), sources: [] });
  expect(images({ id: "p", name: "Café", logo_url: " /logo.png ", avatarUrl: "/foto.png" }).sources).toEqual(["/logo.png", "/foto.png"]);
});
