// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { auth, toast, router } = vi.hoisted(() => ({
  auth: { login: vi.fn(), register: vi.fn(), confirmPasswordReset: vi.fn() },
  toast: { error: vi.fn(), success: vi.fn() },
  router: { push: vi.fn(), refresh: vi.fn() },
}));
vi.mock("@/app/actions/auth", () => auth);
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import LoginPage from "@/app/login/page";
import RegisterPage from "@/app/register/page";
import ResetPasswordPage from "@/app/reset-password/page";

const user = userEvent.setup({ delay: null });
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const fill = async (values: Record<string, string>) => {
  for (const [label, value] of Object.entries(values)) {
    await user.clear(field(label));
    if (value) await user.type(field(label), value);
  }
};
const submit = (name: string) => user.click(screen.getByRole("button", { name }));
const failure = { status: "error", errors: [{ title: "No se pudo", message: "Detalle del fallo" }] };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("iniciar sesión", () => {
  const open = async (reason?: string) => render(await LoginPage({ searchParams: Promise.resolve({ reason }) }));

  it("avisa cuando la sesión caducó", async () => {
    const { unmount } = await open("session-expired");
    expect(screen.getByRole("status").textContent).toContain("sesión");
    unmount();
    await open();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("entra al panel", async () => {
    auth.login.mockResolvedValue({ status: "success", data: {} });
    await open();
    await submit("Iniciar sesión");
    expect(toast.error).toHaveBeenCalledWith("Datos incompletos", expect.anything());
    expect(auth.login).not.toHaveBeenCalled();

    await fill({ "Correo electrónico": "ana@cafe.test", Contraseña: "secreta1" });
    await user.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
    expect(field("Contraseña").type).toBe("text");
    await submit("Iniciar sesión");
    expect(auth.login).toHaveBeenCalledWith({ email: "ana@cafe.test", password: "secreta1", remember: true });
    expect(router.push).toHaveBeenCalledWith("/dashboard");
  });

  it("muestra el motivo si falla", async () => {
    auth.login.mockResolvedValue(failure);
    await open();
    await fill({ "Correo electrónico": "ana@cafe.test", Contraseña: "secreta1" });
    await submit("Iniciar sesión");
    expect(await screen.findByText("Detalle del fallo")).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe("crear cuenta", () => {
  const valid = { "Nombre de usuario": "Ana1", "Correo electrónico": "ana@cafe.test", Contraseña: "secreta1", "Confirmar contraseña": "secreta1" };

  it.each([
    [{ "Nombre de usuario": "" }, "Datos incompletos"],
    [{ "Nombre de usuario": "ana!!" }, "Nombre de usuario inválido"],
    [{ Contraseña: "corta" }, "Contraseña corta"],
    [{ "Confirmar contraseña": "otra" }, "Las contraseñas no coinciden"],
  ])("no envía %o", async (change, title) => {
    render(<RegisterPage />);
    await fill({ ...valid, ...change });
    await submit("Crear cuenta");
    expect(toast.error.mock.calls[0][0]).toBe(title);
    expect(auth.register).not.toHaveBeenCalled();
  });

  it("crea la cuenta y lleva al inicio de sesión", async () => {
    auth.register.mockResolvedValueOnce({ status: "error", errors: [] }).mockResolvedValue({ status: "success", data: {} });
    render(<RegisterPage />);
    await user.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
    expect(field("Confirmar contraseña").type).toBe("text");
    await fill(valid);
    await submit("Crear cuenta");
    expect(await screen.findByText("No se pudo crear la cuenta")).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();

    await submit("Crear cuenta");
    expect(auth.register).toHaveBeenLastCalledWith({ name: "ana1", email: "ana@cafe.test", password: "secreta1" });
    expect(router.push).toHaveBeenCalledWith("/login");
  });
});

describe("cambiar la contraseña con el enlace del correo", () => {
  const open = async (token?: string) => render(await ResetPasswordPage({ searchParams: Promise.resolve({ token }) }));

  it("explica que el enlace no es válido", async () => {
    await open();
    expect(screen.getByText("Enlace inválido")).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/login");
  });

  it.each([
    ["", "", "Datos incompletos"],
    ["corta", "corta", "Contraseña muy corta"],
    ["secreta1", "secreta2", "No coinciden"],
  ])("no envía «%s» y «%s»", async (password, confirmation, title) => {
    await open("abc");
    await fill({ "Nueva contraseña": password, "Confirmar contraseña": confirmation });
    await submit("Guardar contraseña");
    expect(toast.error.mock.calls[0][0]).toBe(title);
    expect(auth.confirmPasswordReset).not.toHaveBeenCalled();
  });

  it("muestra el motivo si falla y permite repetir", async () => {
    auth.confirmPasswordReset.mockResolvedValueOnce(failure).mockResolvedValue({ status: "success", data: { message: "" } });
    await open(" abc ");
    await user.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
    await fill({ "Nueva contraseña": "secreta1", "Confirmar contraseña": "secreta1" });
    await submit("Guardar contraseña");
    expect(auth.confirmPasswordReset).toHaveBeenCalledWith({ token: "abc", newPassword: "secreta1" });
    expect(await screen.findByText("Detalle del fallo")).toBeTruthy();

    // jsdom no navega ni deja sustituir `location`: se sustituye `window` solo para este envío.
    const assign = vi.fn();
    vi.stubGlobal("window", new Proxy(window, { get: (target, key) => (key === "location" ? { assign, href: "http://localhost/" } : Reflect.get(target, key)) }));
    await submit("Guardar contraseña");
    vi.unstubAllGlobals();
    expect(assign).toHaveBeenCalledExactlyOnceWith("/login");
    expect(toast.success).toHaveBeenCalledWith("Contraseña actualizada", {
      description: "Ya puedes iniciar sesión con tu nueva contraseña.",
    });
  });
});
