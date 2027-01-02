import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch as runsOn } from "next/experimental/testing/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { remove } = vi.hoisted(() => ({ remove: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ delete: remove }) }));

import { GET as logout } from "@/app/logout/route";

import { config, proxy } from "./proxy";

const token = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.x`;
const now = Math.floor(Date.now() / 1000);
const valid = token({ exp: now + 600 });
const visit = (path: string, session?: string) =>
  proxy(new NextRequest(`https://cms.test${path}`, { headers: session ? { cookie: `session=${session}; accessToken=a` } : {} }));
const target = (response: Response) => response.headers.get("location");

describe("rutas protegidas", () => {
  it.each(["/", "/dashboard", "/dashboard/projects/p1/banners", "/login", "/register", "/reset-password"])("se ejecuta en %s", (url) => {
    expect(runsOn({ config, url })).toBe(true);
  });

  it.each(["/logout", "/_next/static/app.js"])("no se ejecuta en %s", (url) => {
    expect(runsOn({ config, url })).toBe(false);
  });

  it.each(["/", "/dashboard", "/dashboard/projects/p1"])("%s pide iniciar sesión", (path) => {
    expect(target(visit(path))).toBe("https://cms.test/login");
    expect(target(visit(path, valid))).toBeNull();
  });

  it.each(["/login", "/register"])("%s lleva al panel con la sesión iniciada", (path) => {
    expect(target(visit(path))).toBeNull();
    expect(target(visit(path, valid))).toBe("https://cms.test/dashboard");
  });

  it.each([token({ exp: now - 1 }), "ilegible", "x.e30x.x"])("borra las cookies de una sesión que no sirve", (session) => {
    const response = visit("/login", session);
    expect(target(response)).toBe("https://cms.test/login");
    expect(response.cookies.get("session")?.value).toBe("");
    expect(response.cookies.get("accessToken")?.value).toBe("");
  });

  it("una sesión sin caducidad es válida", () => {
    expect(target(visit("/dashboard", token({})))).toBeNull();
  });
});

describe("cerrar sesión", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://cms.test"));

  it.each([
    ["/logout", "https://cms.test/login"],
    ["/logout?reason=session-expired", "https://cms.test/login?reason=session-expired"],
    ["/logout?reason=otro", "https://cms.test/login"],
  ])("%s borra las cookies y va a %s", async (path, expected) => {
    remove.mockClear();
    expect(target(await logout(new NextRequest(`https://cms.test${path}`)))).toBe(expected);
    expect(remove.mock.calls.flat()).toEqual(["session", "accessToken"]);
  });
});
