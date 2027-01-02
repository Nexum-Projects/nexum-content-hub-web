import { beforeEach, describe, expect, it, vi } from "vitest";

const { api, store } = vi.hoisted(() => ({
  api: { post: vi.fn() },
  store: { get: vi.fn(), set: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/app/actions/baseAxios", () => ({ default: api }));
vi.mock("next/headers", () => ({ cookies: async () => store }));
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));

import { confirmPasswordReset, getAuthenticatedUserId, getSession, login, logout, register } from ".";

const ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const token = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;
const cookies = (values: Record<string, string>) => store.get.mockImplementation((name: string) => (values[name] ? { value: values[name] } : undefined));
const inDays = (date: Date) => Math.round((date.getTime() - Date.now()) / 86_400_000);

beforeEach(() => vi.resetAllMocks());

describe("login", () => {
  it.each([
    [true, 30],
    [false, 7],
  ])("con recordar=%s la sesión dura %i días", async (remember, days) => {
    const data = { accessToken: "a", refreshToken: "r" };
    api.post.mockResolvedValue({ data: { data } });
    expect(await login({ email: "ana@cafe.test", password: "x", remember })).toEqual({ status: "success", data });
    expect(api.post).toHaveBeenCalledWith("/auth/login", { email: "ana@cafe.test", password: "x" });
    const [[name, value, options], access] = store.set.mock.calls;
    expect([name, value, access[0], access[1]]).toEqual(["session", "r", "accessToken", "a"]);
    expect(options.httpOnly).toBe(true);
    expect(inDays(options.expires)).toBe(days);
  });

  it("no llama a la API con un correo inválido", async () => {
    const invalidEmail = { status: "error", errors: [{ message: expect.stringContaining("Ingresa un correo válido") }] };
    expect(await login({ email: "ana", password: "x" })).toMatchObject(invalidEmail);
    expect(await register({ name: "ana", email: "ana", password: "secreto" })).toMatchObject(invalidEmail);
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe("registro y contraseña", () => {
  it("registra sin abrir sesión", async () => {
    expect(await register({ name: "ana", email: "ana@cafe.test", password: "secreto" })).toEqual({ status: "success", data: null });
    expect(api.post).toHaveBeenCalledWith("/auth/register", { name: "ana", email: "ana@cafe.test", password: "secreto" });
    expect(store.set).not.toHaveBeenCalled();
    expect(await register({ name: "ana", email: "ana@cafe.test", password: "1" })).toMatchObject({ status: "error" });
  });

  it.each([{ message: "listo" }, { data: { message: "listo" } }])("acepta la respuesta %o", async (data) => {
    api.post.mockResolvedValue({ data });
    expect(await confirmPasswordReset({ token: " t ", newPassword: "secreto" })).toEqual({ status: "success", data: { message: "listo" } });
    expect(api.post).toHaveBeenCalledWith("/auth/password-reset/confirm", { token: "t", newPassword: "secreto" });
  });

  it("rechaza una respuesta desconocida", async () => {
    api.post.mockResolvedValue({ data: {} });
    expect(await confirmPasswordReset({ token: "t", newPassword: "secreto" })).toMatchObject({ status: "error" });
  });
});

describe("sesión", () => {
  it("lee la cookie solo si está vigente", async () => {
    cookies({});
    expect(await getSession()).toBeNull();
    cookies({ session: token({ exp: 1 }) });
    expect(await getSession()).toBeNull();
    cookies({ session: token({ name: "ana" }) });
    expect(await getSession()).toEqual({ name: "ana" });
  });

  it.each([
    [{ accessToken: token({ id: ID }) }, ID],
    [{ accessToken: token({ sub: "ana@cafe.test" }), session: token({ jti: ID }) }, ID],
    [{ session: token({ sub: ID }) }, ID],
    [{ session: token({ sub: "ana@cafe.test" }) }, null],
    [{ session: "roto" }, null],
  ])("busca el id del usuario en los tokens", async (values, expected) => {
    cookies(values as Record<string, string>);
    expect(await getAuthenticatedUserId()).toBe(expected);
  });

  it("al salir borra las dos cookies", async () => {
    await logout();
    expect(store.delete.mock.calls).toEqual([["session"], ["accessToken"]]);
  });
});
